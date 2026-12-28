# Publishes the games and the scoreboard to AWS. Run it again after any change.
#   Creates or updates the stack in site.yaml, uploads api/index.js and the site files, then clears the CDN cache.
#   -TownHost names the machine made by town.yaml. -Domain, -Certificate and -Zone give the site its own name (see README). They are remembered, so they are only needed the first time.
param([string]$StackName = 'fall-line', [string]$Region = 'us-west-2', [string]$AccountId = '509869771638', [string]$TownHost = '', [string]$Domain = '', [string]$Certificate = '', [string]$Zone = '')
$ErrorActionPreference = 'Stop'
$env:AWS_PAGER = ''
$root = Split-Path $PSScriptRoot -Parent
function Invoke-Aws { $out = & aws @args; if ($LASTEXITCODE) { throw "aws $($args -join ' ') failed" }; $out }

$account = Invoke-Aws sts get-caller-identity --query Account --output text
if ($account -ne $AccountId) { throw "Signed in to AWS account $account, expected $AccountId." }

$set = @(foreach ($p in 'TownHost', 'Domain', 'Certificate') { $v = Get-Variable $p -ValueOnly; if ($v) { "$p=$v" } }); if ($set) { $set = @('--parameter-overrides') + $set }
Invoke-Aws cloudformation deploy --stack-name $StackName --region $Region --template-file (Join-Path $PSScriptRoot 'site.yaml') --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset @set | Out-Host
$site = @{}
(Invoke-Aws cloudformation describe-stacks --stack-name $StackName --region $Region --query 'Stacks[0].Outputs' --output json | Out-String | ConvertFrom-Json) |
  ForEach-Object { $site[$_.OutputKey] = $_.OutputValue }

# The name's DNS records, only when -Domain and -Zone are given. Z2FDTNDATAQYW2 is CloudFront itself.
if ($Domain -and $Zone) {
  $changes = foreach ($n in $Domain, "www.$Domain") { foreach ($t in 'A', 'AAAA') { @{ Action = 'UPSERT'; ResourceRecordSet = @{ Name = $n; Type = $t; AliasTarget = @{ DNSName = $site.CdnName; HostedZoneId = 'Z2FDTNDATAQYW2'; EvaluateTargetHealth = $false } } } } }
  $records = Join-Path ([IO.Path]::GetTempPath()) "$StackName-dns.json"
  [IO.File]::WriteAllText($records, (@{ Changes = @($changes) } | ConvertTo-Json -Depth 6))
  Invoke-Aws route53 change-resource-record-sets --hosted-zone-id $Zone --change-batch "file://$records" --query ChangeInfo.Status --output text | Out-Host
  Remove-Item $records
}

# Scoreboard code
$zip = Join-Path ([IO.Path]::GetTempPath()) "$StackName-api.zip"
Compress-Archive -Path (Join-Path $root 'api\*.js') -DestinationPath $zip -Force
Invoke-Aws lambda update-function-code --function-name $site.ApiFunction --region $Region --zip-file "fileb://$zip" --query LastUpdateStatus --output text | Out-Host
Invoke-Aws lambda wait function-updated --function-name $site.ApiFunction --region $Region
Remove-Item $zip

# The copy that goes online. Its scripts and style sheets have a fingerprint of their content in their names, so a changed file is a new file.
$release = Join-Path ([IO.Path]::GetTempPath()) "$StackName-release-$PID"
& node (Join-Path $PSScriptRoot 'release.mjs') $release | Out-Host; if ($LASTEXITCODE) { throw 'Making the release failed' }
# Browsers keep those for good. Pages and pictures keep their names, so browsers re-check them each time; the CDN keeps its copy until the invalidation below.
$forever = 'public, max-age=31536000, immutable'
$cache = 'public, max-age=0, s-maxage=31536000, must-revalidate'
$bucket = "s3://$($site.Bucket)"
# Types are set here because Windows can label .js as text/plain, which the nosniff header would then block.
Invoke-Aws s3 sync (Join-Path $root 'img') "$bucket/img" --region $Region --exclude '*' --include '*.webp' --content-type 'image/webp' --cache-control $cache | Out-Host
Invoke-Aws s3 sync (Join-Path $root 'img') "$bucket/img" --region $Region --exclude '*' --include '*.jpg' --content-type 'image/jpeg' --cache-control $cache | Out-Host
Invoke-Aws s3 sync (Join-Path $root 'img') "$bucket/img" --region $Region --exclude '*' --include '*.mp4' --content-type 'video/mp4' --cache-control $cache | Out-Host
Invoke-Aws s3 sync (Join-Path $root 'img') "$bucket/img" --region $Region --exclude '*' --include '*.svg' --content-type 'image/svg+xml' --cache-control $cache | Out-Host
# Sound: every recording has its fingerprint in its name, so browsers may keep it for good. The lists that name them go after them, and are checked each time.
Invoke-Aws s3 sync (Join-Path $root 'audio') "$bucket/audio" --region $Region --exclude '*' --include '*.mp3' --content-type 'audio/mpeg' --cache-control 'public, max-age=31536000, immutable' | Out-Host
Invoke-Aws s3 sync (Join-Path $root 'audio') "$bucket/audio" --region $Region --exclude '*' --include '*.json' --content-type 'application/json; charset=utf-8' --cache-control $cache | Out-Host
Invoke-Aws s3 sync (Join-Path $release 'js') "$bucket/js" --region $Region --size-only --content-type 'text/javascript; charset=utf-8' --cache-control $forever | Out-Host
foreach ($f in (Get-ChildItem $release -Filter '*.css').Name) { Invoke-Aws s3 cp (Join-Path $release $f) "$bucket/$f" --region $Region --content-type 'text/css; charset=utf-8' --cache-control $forever | Out-Host }
# The town server's code. Its machine looks for a new one every two minutes and restarts itself. The time stamps are fixed, so the file only changes when the code does.
$tgz = Join-Path ([IO.Path]::GetTempPath()) "$StackName-town.tgz"
& node (Join-Path $PSScriptRoot 'pack-town.js') $tgz; if ($LASTEXITCODE) { throw 'Packing the town server failed' }
Invoke-Aws s3 cp $tgz "$bucket/server/town.tgz" --region $Region --content-type 'application/gzip' --cache-control $cache | Out-Host
Remove-Item $tgz
# What the pages that are online now use, and everything that lies in the bucket
$keys = (Invoke-Aws s3api list-objects-v2 --bucket $site.Bucket --region $Region --query 'Contents[].Key' --output json | Out-String | ConvertFrom-Json) | ForEach-Object { $_ }
$before = Join-Path $release 'before.txt'; if ($keys -contains 'release.txt') { Invoke-Aws s3 cp "$bucket/release.txt" $before --region $Region | Out-Host }
# Pages go last, so they never point at files that are not there yet.
foreach ($f in (Get-ChildItem $release -Filter '*.html').Name | Sort-Object { $_ -eq 'index.html' }) { Invoke-Aws s3 cp (Join-Path $release $f) "$bucket/$f" --region $Region --content-type 'text/html; charset=utf-8' --cache-control $cache | Out-Host }
Invoke-Aws s3 cp (Join-Path $release 'release.txt') "$bucket/release.txt" --region $Region --content-type 'text/plain' --cache-control $cache | Out-Host
# Then drop the scripts and style sheets that neither these pages nor the ones before them use. Whoever has just opened an old page can still finish loading it.
if (Test-Path $before) {
  $keep = @(Get-Content (Join-Path $release 'release.txt')) + @(Get-Content $before)
  $gone = @($keys | Where-Object { $_ -match '^(js/.+\.js|[^/]+\.css)$' -and $keep -notcontains $_ })
  if ($gone) {
    $list = Join-Path $release 'gone.json'; [IO.File]::WriteAllText($list, (@{ Quiet = $true; Objects = @($gone | ForEach-Object { @{ Key = $_ } }) } | ConvertTo-Json -Depth 4))
    Invoke-Aws s3api delete-objects --bucket $site.Bucket --region $Region --delete "file://$list" | Out-Host; "$($gone.Count) old files removed" | Out-Host
  }
}
# And the recordings that are no longer part of the site.
Invoke-Aws s3 sync (Join-Path $root 'audio') "$bucket/audio" --region $Region --exclude '*' --include '*.mp3' --content-type 'audio/mpeg' --cache-control 'public, max-age=31536000, immutable' --delete | Out-Host
Remove-Item $release -Recurse

$inv = Invoke-Aws cloudfront create-invalidation --distribution-id $site.DistributionId --paths '/*' --query 'Invalidation.Id' --output text
Invoke-Aws cloudfront wait invalidation-completed --distribution-id $site.DistributionId --id $inv
$site.Url
