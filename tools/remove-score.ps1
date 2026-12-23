# Takes a name off the scoreboard. Lists what it found and asks before each one is deleted.
#   .\tools\remove-score.ps1 -Name "Rude Name"
[CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
param([Parameter(Mandatory)][string]$Name, [string]$StackName = 'fall-line', [string]$Region = 'us-west-2')
$ErrorActionPreference = 'Stop'
$env:AWS_PAGER = ''
function Invoke-Aws { $out = & aws @args; if ($LASTEXITCODE) { throw "aws $($args[0..1] -join ' ') failed" }; $out }

$table = Invoke-Aws cloudformation describe-stacks --stack-name $StackName --region $Region --query "Stacks[0].Outputs[?OutputKey=='ScoresTable'].OutputValue" --output text
# Values go through files, because Windows PowerShell strips the quotes from JSON arguments.
$tmp = New-TemporaryFile
function Save-Json($value) { [IO.File]::WriteAllText($tmp, ($value | ConvertTo-Json -Compress -Depth 5)); "file://$tmp" }
try {
  $rows = (Invoke-Aws dynamodb query --table-name $table --region $Region --index-name all --key-condition-expression 'board = :b' --expression-attribute-values (Save-Json @{ ':b' = @{ S = 'all' } }) --output json | Out-String | ConvertFrom-Json).Items | Where-Object { $_.name.S -eq $Name }
  if (-not $rows) { "Nobody called '$Name' is on the scoreboard."; return }
  foreach ($r in $rows) {
    if ($PSCmdlet.ShouldProcess("$($r.name.S), $($r.game.S), $($r.score.N) points", 'Delete score')) {
      Invoke-Aws dynamodb delete-item --table-name $table --region $Region --key (Save-Json @{ pk = @{ S = $r.pk.S }; sk = @{ S = $r.sk.S } })
      "Deleted $($r.name.S), $($r.game.S), $($r.score.N)."
    }
  }
} finally { Remove-Item $tmp -Confirm:$false }
