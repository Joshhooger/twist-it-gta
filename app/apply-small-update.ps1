param([Parameter(Mandatory=$true)][string]$Plan)
$ErrorActionPreference='Stop'
$p=Get-Content -LiteralPath $Plan -Raw | ConvertFrom-Json
$root=[IO.Path]::GetFullPath($p.root).TrimEnd('\')
$stage=[IO.Path]::GetFullPath((Split-Path -LiteralPath $Plan))
function Resolve-Target($relative){
 if($relative -notmatch '^(resources/app\.asar|resources/core/[A-Za-z0-9_./-]+|Corresponding-Source\.zip|SOURCE\.json|LICENSE\.txt|NOTICE\.txt|THIRD_PARTY_NOTICES\.md)$' -or ($relative.Split('/') | Where-Object {$_ -eq '..' -or $_ -eq '.' -or $_ -eq ''})){throw 'Unsafe update path'}
 $dest=[IO.Path]::GetFullPath((Join-Path $root $relative.Replace('/','\')))
 if(-not $dest.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Update path escaped installation'}
 $walk=$dest
 while($walk -ne $root){if((Test-Path -LiteralPath $walk) -and ((Get-Item -LiteralPath $walk -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Update path contains a link'};$walk=Split-Path -Parent $walk}
 return $dest
}
function Digest($file){if(Test-Path -LiteralPath $file){$stream=[IO.File]::OpenRead($file);$sha=[Security.Cryptography.SHA256]::Create();try{return ([BitConverter]::ToString($sha.ComputeHash($stream))).Replace('-','').ToLower()}finally{$stream.Dispose();$sha.Dispose()}};return $null}
function State($value){[IO.File]::WriteAllText((Join-Path $stage 'status.txt'),$value)}
$applied=@();$started=$null
try {
 $old=Get-Process -Id $p.pid -ErrorAction SilentlyContinue
 if($old -and -not $old.WaitForExit(60000)){throw 'Close Twist It before updating'}
 # Validate everything again after the original app has exited, before changing files.
 for($i=0;$i -lt $p.files.Count;$i++){
  $f=$p.files[$i];$dest=Resolve-Target $f.path
  if((Digest $dest) -ne $f.before){throw 'Installed files changed. Use the full installer'}
  if($f.after -and (Digest (Join-Path $stage "new\$i")) -ne $f.after){throw 'Staged update changed'}
  if($f.before){Copy-Item -LiteralPath $dest -Destination (Join-Path $stage "backup\$i")}
 }
 State 'applying'
 for($i=0;$i -lt $p.files.Count;$i++){
  $f=$p.files[$i];$dest=Resolve-Target $f.path;$applied+=,$i
  if($f.after){[IO.Directory]::CreateDirectory((Split-Path -Parent $dest)) | Out-Null;Copy-Item -LiteralPath (Join-Path $stage "new\$i") -Destination $dest -Force}
  elseif(Test-Path -LiteralPath $dest){Remove-Item -LiteralPath $dest}
 }
 State 'starting'
 $env:TWIST_GTA_USER_DATA=$p.userData
 $started=Start-Process -FilePath $p.exe -ArgumentList @("--twist-update-health=$($p.token)") -WorkingDirectory $root -WindowStyle Hidden -PassThru
 $healthy=Join-Path $stage 'healthy'
 $waitSeconds=120
 if($p.healthTimeoutSeconds){$waitSeconds=[Math]::Max(5,[Math]::Min(120,[int]$p.healthTimeoutSeconds))}
 $deadline=[DateTime]::UtcNow.AddSeconds($waitSeconds)
 while(-not (Test-Path -LiteralPath $healthy)){
  if([DateTime]::UtcNow -gt $deadline){throw 'Updated app did not finish startup'}
  Start-Sleep -Milliseconds 500
 }
 State 'complete'
} catch {
 $message=$_.Exception.Message
 if($applied.Count){
  if($started){Stop-Process -Id $started.Id -Force -ErrorAction SilentlyContinue;Start-Sleep -Milliseconds 1000}
  try{
   foreach($i in ($applied | Sort-Object -Descending)){
    $f=$p.files[$i];$dest=Resolve-Target $f.path
    if($f.before){Copy-Item -LiteralPath (Join-Path $stage "backup\$i") -Destination $dest -Force}
    elseif(Test-Path -LiteralPath $dest){Remove-Item -LiteralPath $dest}
   }
   State ('rolled-back: '+$message)
   $env:TWIST_GTA_USER_DATA=$p.userData
   Start-Process -FilePath $p.exe -WorkingDirectory $root -WindowStyle Hidden
  }catch{State ('recovery-needed: '+$_.Exception.Message)}
 }else{State ('not-installed: '+$message);$env:TWIST_GTA_USER_DATA=$p.userData;Start-Process -FilePath $p.exe -WorkingDirectory $root -WindowStyle Hidden}
 exit 1
}
