# Run manually from the repo root using PowerShell 7 and Azure CLI.
# Use a dedicated, unused Speech F0 resource. Never run in CI or at playback.
param(
 [Parameter(Mandatory)][string]$sub,
 [Parameter(Mandatory)][string]$group,
 [Parameter(Mandatory)][string]$account
)
$ErrorActionPreference="Stop"
$resource=az cognitiveservices account show --subscription $sub -g $group -n $account -o json | ConvertFrom-Json
if($resource.sku.name -ne "F0" -or $resource.kind -ne 'SpeechServices' -or $resource.location -ne 'uaenorth'){throw 'Free UAE Speech resource required'}
$key=az cognitiveservices account keys list --subscription $sub -g $group -n $account --query key1 -o tsv
if(!$key){throw 'No access key'}
$uri="https://uaenorth.tts.speech.microsoft.com/cognitiveservices"
$headers=@{'Ocp-Apim-Subscription-Key'=$key}
$voices=Invoke-RestMethod "$uri/voices/list" -Headers $headers
$map=@{host=@("en-US-JennyNeural","ar-AE-FatimaNeural");safety=@("en-GB-SoniaNeural","ar-SA-ZariyahNeural");matching=@("en-US-GuyNeural","ar-AE-HamdanNeural");dispatch=@("en-GB-RyanNeural","ar-SA-HamedNeural");impact=@("en-US-AriaNeural","ar-KW-NouraNeural")}
$lines=Get-Content -Raw -Encoding utf8 apps/web/src/components/narration.json | ConvertFrom-Json -AsHashtable
$headers["X-Microsoft-OutputFormat"]="audio-24khz-48kbitrate-mono-mp3"
$jobs=foreach($i in 0,1){
 $lang=@('en','ar')[$i]
 $folder="apps/web/public/voice/$lang"
 New-Item -ItemType Directory -Force $folder|Out-Null
 foreach($id in $lines.Keys){
  $voice=$map[$lines[$id][0]][$i]
  if($voice -notin $voices.ShortName){throw "Unavailable: $voice"}
  $locale=$voice.Substring(0,5)
  $content=[Security.SecurityElement]::Escape($lines[$id][$i+1])
  $xml="<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='$locale'><voice name='$voice'>$content</voice></speak>"
  [pscustomobject]@{Body=$xml;Path="$folder/$id.mp3";Size=$xml.Length}
 }
}
$sum=($jobs|Measure-Object Size -Sum).Sum
if($sum -gt 20000 -or $jobs.Count -gt 60){throw 'Batch limit exceeded'}
Write-Output "F0, $($jobs.Count) clips, $sum SSML characters"
foreach($job in $jobs){
 if(Test-Path -LiteralPath $job.Path){continue}
 $bytes=[Text.Encoding]::UTF8.GetBytes($job.Body)
 $audio=Invoke-WebRequest "$uri/v1" -Headers $headers -Method Post -ContentType 'application/ssml+xml' -Body $bytes -UserAgent SaveEveryBiteDemo -TimeoutSec 35
 if($audio.Content.Length -lt 3000){throw "Empty clip"}
 [IO.File]::WriteAllBytes((Join-Path $PWD $job.Path),$audio.Content)
 Write-Output $job.Path
 Start-Sleep -Milliseconds 3150
}
