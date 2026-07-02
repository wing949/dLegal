param(
    [string]$Root = (Split-Path -Parent $PSScriptRoot),
    [switch]$IncludePdf
)

$ErrorActionPreference = "Stop"
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

function Normalize-Text {
    param([string]$Text)
    if (-not $Text) { return "" }
    return ($Text -replace [char]0x00A0, " " -replace "\s+", " ").Trim()
}

function Read-DocxText {
    param([string]$Path)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
    try {
        $entry = $zip.GetEntry("word/document.xml")
        if (-not $entry) { return "" }
        $reader = [System.IO.StreamReader]::new($entry.Open(), [System.Text.Encoding]::UTF8)
        try {
            $xml = $reader.ReadToEnd()
        } finally {
            $reader.Close()
        }
        $text = $xml -replace "</w:p>", "`n" -replace "</w:tr>", "`n"
        $text = $text -replace "<[^>]+>", " "
        $text = [System.Net.WebUtility]::HtmlDecode($text)
        return Normalize-Text $text
    } finally {
        $zip.Dispose()
    }
}

function Read-WordText {
    param(
        [object]$Word,
        [string]$Path
    )
    $doc = $null
    try {
        $doc = $Word.Documents.Open($Path, $false, $true)
        return Normalize-Text $doc.Content.Text
    } catch {
        return ""
    } finally {
        if ($doc) { $doc.Close($false) | Out-Null }
    }
}

function Get-SourceText {
    param(
        [object]$Word,
        [string[]]$Paths
    )

    $parts = New-Object System.Collections.Generic.List[string]
    $candidatePaths = @($Paths | Where-Object { [System.IO.Path]::GetExtension($_).ToLowerInvariant() -eq ".docx" })
    if (-not $candidatePaths.Count -and $IncludePdf) {
        $candidatePaths = @($Paths | Where-Object { [System.IO.Path]::GetExtension($_).ToLowerInvariant() -eq ".pdf" } | Select-Object -First 1)
    }

    foreach ($path in $candidatePaths) {
        if (-not (Test-Path $path)) { continue }
        $ext = [System.IO.Path]::GetExtension($path).ToLowerInvariant()
        $text = ""
        if ($ext -eq ".docx") {
            $text = Read-DocxText $path
        } elseif ($IncludePdf -and $ext -eq ".pdf") {
            $text = Read-WordText $Word $path
        }
        if ($text) { $parts.Add($text) }
    }
    return Normalize-Text ($parts -join " ")
}

function Get-Between {
    param(
        [string]$Text,
        [string]$StartPattern,
        [string]$EndPattern
    )
    $match = [regex]::Match($Text, $StartPattern, "IgnoreCase")
    if (-not $match.Success) { return "" }
    $start = $match.Index
    $afterStart = $match.Index + $match.Length
    $endMatch = [regex]::Match($Text.Substring($afterStart), $EndPattern, "IgnoreCase")
    $end = if ($endMatch.Success) { $afterStart + $endMatch.Index } else { $Text.Length }
    return $Text.Substring($start, $end - $start).Trim()
}

function Get-ArticleText {
    param(
        [string]$Text,
        [int]$Article
    )
    return Get-Between $Text "(?<!\d)Điều\s+$Article(?:\.|\s)+" "(?<!\d)Điều\s+$($Article + 1)(?:\.|\s)+"
}

function Get-AppendixText {
    param(
        [string]$Text,
        [string]$Basis
    )
    if (-not $Text -or -not $Basis) { return "" }
    $lookup = Normalize-Text $Basis
    $anchors = New-Object System.Collections.Generic.List[string]
    if ($lookup -match "Phụ lục\s+([IVXLC\.]+)") {
        $appendix = [regex]::Escape($Matches[1])
        $anchors.Add("Phụ\s+lục\s+$appendix(?![IVXLC])")
    }
    if ($lookup -match "phần\s+([A-Z])") {
        $anchors.Add("Phần\s+$([regex]::Escape($Matches[1]))")
    }
    if ($lookup -match "mục\s+([IVXLC]+)") {
        $anchors.Add("Mục\s+$([regex]::Escape($Matches[1]))(?![IVXLC])")
    }
    if ($lookup -match "khoản\s+(\d+)") {
        $anchors.Add("(?<!\d)$([regex]::Escape($Matches[1]))\.\s+")
    }
    if ($lookup -match "điểm\s+([a-zđ])") {
        $anchors.Add("(^|\s)$([regex]::Escape($Matches[1]))\)\s+")
    }
    if (-not $anchors.Count) { return "" }

    $position = 0
    foreach ($anchor in $anchors) {
        $slice = $Text.Substring($position)
        $match = [regex]::Match($slice, $anchor, "IgnoreCase")
        if (-not $match.Success) { return "" }
        $position += $match.Index
    }

    $endPatterns = @("Phụ\s+lục\s+[IVXLC\.]+", "Phần\s+[A-Z]", "Mục\s+[IVXLC]+(?![IVXLC])", "(?<!\d)\d+\.\s+", "(^|\s)[a-zđ]\)\s+")
    $afterStart = $position + 1
    $end = $Text.Length
    foreach ($pattern in $endPatterns) {
        $m = [regex]::Match($Text.Substring($afterStart), $pattern, "IgnoreCase")
        if ($m.Success) {
            $candidate = $afterStart + $m.Index
            if ($candidate -gt $position -and $candidate -lt $end) { $end = $candidate }
        }
    }
    return $Text.Substring($position, [Math]::Min($end - $position, 2500)).Trim()
}

function Is-SpecificBasis {
    param([string]$Basis)
    return $Basis -match "Điều\s+\d+|khoản\s+\d+|điểm\s+[a-zđ]|mục\s+[IVXLC\d]+|Phụ lục"
}

function Get-ClauseText {
    param(
        [string]$ArticleText,
        [int]$Clause
    )
    if (-not $ArticleText) { return "" }
    return Get-Between $ArticleText "(?<!\d)$Clause\.\s+" "(?<!\d)$($Clause + 1)\.\s+"
}

function Get-PointText {
    param(
        [string]$ClauseText,
        [string]$Point
    )
    if (-not $ClauseText) { return "" }
    $letters = @("a","b","c","d","đ","e","g","h","i","k","l","m","n","o","p","q")
    $idx = [Array]::IndexOf($letters, $Point.ToLowerInvariant())
    $next = if ($idx -ge 0 -and $idx -lt $letters.Length - 1) { $letters[$idx + 1] } else { "" }
    $endPattern = if ($next) { "(^|\s)$next\)\s+" } else { "$.^" }
    $content = Get-Between $ClauseText "(^|\s)$Point\)\s+" $endPattern
    return $content.Trim()
}

function Get-DocIdFromBasis {
    param(
        [string]$Basis,
        [string]$Context
    )
    $basisText = "$Basis"
    if ($basisText -match "Luật BVMT 2020|Luật Bảo vệ môi trường 2020") { return ConvertTo-CanonicalDocId "72/2020/QH14" }
    if ($basisText -match "Luật Xây dựng 2025") { return ConvertTo-CanonicalDocId "135/2025/QH15" }
    if ($basisText -match "Luật Đất đai 2024") { return ConvertTo-CanonicalDocId "31/2024/QH15" }
    if ($basisText -match "Luật Quy hoạch đô thị") { return ConvertTo-CanonicalDocId "47/2024/QH15" }

    $basisDocPatterns = @(
        "\d+/\d+/NĐ-CP",
        "\d+/\d+/QH\d+",
        "\d+(?:\.\d+)?/\d+/NQ-CP",
        "\d+/\d+/TT-[A-ZĐ-]+"
    )
    foreach ($pattern in $basisDocPatterns) {
        $m = [regex]::Match($basisText, $pattern, "IgnoreCase")
        if ($m.Success) { return ConvertTo-CanonicalDocId $m.Value }
    }

    $text = "$Basis $Context"
    $patterns = @(
        "\d+/\d+/NĐ-CP",
        "\d+/\d+/QH\d+",
        "\d+(?:\.\d+)?/\d+/NQ-CP",
        "\d+/\d+/TT-[A-ZĐ-]+"
    )
    foreach ($pattern in $patterns) {
        $m = [regex]::Match($text, $pattern, "IgnoreCase")
        if ($m.Success) { return ConvertTo-CanonicalDocId $m.Value }
    }
    if ($text -match "Luật BVMT 2020|Luật Bảo vệ môi trường 2020") { return ConvertTo-CanonicalDocId "72/2020/QH14" }
    if ($text -match "Luật Xây dựng 2025") { return ConvertTo-CanonicalDocId "135/2025/QH15" }
    if ($text -match "Luật Đất đai 2024") { return ConvertTo-CanonicalDocId "31/2024/QH15" }
    if ($text -match "Luật Quy hoạch đô thị") { return ConvertTo-CanonicalDocId "47/2024/QH15" }
    return ""
}

function ConvertTo-CanonicalDocId {
    param([string]$DocId)
    return $DocId.ToUpperInvariant().Replace("NĐ-CP", "ND-CP")
}

function Get-ExtractForBasis {
    param(
        [string]$Basis,
        [string]$Context,
        [hashtable]$TextsByDoc
    )

    $docId = Get-DocIdFromBasis $Basis $Context
    if (-not $docId -or -not $TextsByDoc.ContainsKey($docId)) { return $null }
    $lookup = "$Basis $docId"
    $articleMatch = [regex]::Match($lookup, "Điều\s+(\d+)", "IgnoreCase")
    if (-not $articleMatch.Success) {
        $appendixText = Get-AppendixText $TextsByDoc[$docId] $lookup
        if ($appendixText) {
            return [ordered]@{
                key = $Basis
                docId = $docId
                title = "$docId - $Basis"
                content = Normalize-Text $appendixText
            }
        }
        return $null
    }

    $articleNo = [int]$articleMatch.Groups[1].Value
    $articleText = Get-ArticleText $TextsByDoc[$docId] $articleNo
    if (-not $articleText) { return $null }

    $title = "$docId - Điều $articleNo"
    $content = $articleText

    $clauseMatch = [regex]::Match($lookup, "khoản\s+(\d+)", "IgnoreCase")
    if ($clauseMatch.Success) {
        $clauseNo = [int]$clauseMatch.Groups[1].Value
        $clauseText = Get-ClauseText $articleText $clauseNo
        if ($clauseText) {
            $title = "$docId - Điều $articleNo khoản $clauseNo"
            $content = $clauseText

            $pointMatch = [regex]::Match($lookup, "điểm\s+([a-zđ])", "IgnoreCase")
            if ($pointMatch.Success) {
                $point = $pointMatch.Groups[1].Value.ToLowerInvariant()
                $pointText = Get-PointText $clauseText $point
                if ($pointText) {
                    $title = "$docId - Điều $articleNo khoản $clauseNo điểm $point"
                    $content = $pointText
                }
            }
        }
    }

    return [ordered]@{
        key = $Basis
        docId = $docId
        title = $title
        content = Normalize-Text $content
    }
}

function Get-Context {
    param([string]$Basis)
    $patterns = @(
        "\d+/\d+/NĐ-CP",
        "\d+/\d+/QH\d+",
        "\d+(?:\.\d+)?/\d+/NQ-CP",
        "\d+/\d+/TT-[A-ZĐ-]+",
        "Luật BVMT 2020",
        "Luật Bảo vệ môi trường 2020",
        "Luật Xây dựng 2025",
        "Luật Đất đai 2024",
        "Luật Quy hoạch đô thị và nông thôn"
    )
    foreach ($pattern in $patterns) {
        $m = [regex]::Match($Basis, $pattern, "IgnoreCase")
        if ($m.Success) { return $m.Value }
    }
    return ""
}

$roadmapPath = Join-Path $Root "assets/js/data/roadmap-steps.js"
$legalDocsPath = Join-Path $Root "assets/js/data/legal-docs.js"
$outputPath = Join-Path $Root "assets/js/data/legal-basis-extracts.js"

$roadmapText = [System.IO.File]::ReadAllText($roadmapPath, [System.Text.Encoding]::UTF8)
$legalDocsText = [System.IO.File]::ReadAllText($legalDocsPath, [System.Text.Encoding]::UTF8)

$basisValues = [regex]::Matches($roadmapText, '"law_basis"\s*:\s*"([^"]*)"') |
    ForEach-Object { $_.Groups[1].Value } |
    Where-Object { $_ }

$segments = New-Object System.Collections.Generic.List[object]
foreach ($basis in $basisValues) {
    $context = Get-Context $basis
    foreach ($part in ($basis -split ';')) {
        $segment = $part.Trim()
        if ($segment) {
            $segments.Add([pscustomobject]@{ Segment = $segment; Context = $context })
        }
    }
}

$docFileMatches = [regex]::Matches($legalDocsText, '"path"\s*:\s*"([^"]+)"')
$pathsByDoc = @{}
foreach ($match in $docFileMatches) {
    $relativePath = $match.Groups[1].Value
    $fullPath = Join-Path $Root ($relativePath -replace '/', [System.IO.Path]::DirectorySeparatorChar)
    $fileName = [System.IO.Path]::GetFileName($relativePath)
    $docId = ""
    if ($fileName -match '^(\d+(?:_\d+)?)_([0-9]{4})_(NQ-CP)') {
        $docId = "$($Matches[1].Replace('_','.'))/$($Matches[2])/$($Matches[3])"
    } elseif ($fileName -match '^(\d+)_([0-9]{4})_(ND-CP|QH\d+|TT-[A-Z]+)') {
        $docId = "$($Matches[1])/$($Matches[2])/$($Matches[3])"
    }
    if ($docId) {
        $docId = ConvertTo-CanonicalDocId $docId
        if (-not $pathsByDoc.ContainsKey($docId)) { $pathsByDoc[$docId] = New-Object System.Collections.Generic.List[string] }
        $pathsByDoc[$docId].Add($fullPath)
    }
}

$neededDocs = @{}
foreach ($item in $segments) {
    $docId = Get-DocIdFromBasis $item.Segment $item.Context
    if ($docId) { $neededDocs[$docId] = $true }
}

$textsByDoc = @{}
$word = $null
if ($IncludePdf) {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
}
try {
    foreach ($docId in $neededDocs.Keys) {
        if ($pathsByDoc.ContainsKey($docId)) {
            $paths = [string[]]$pathsByDoc[$docId]
            if (-not $IncludePdf) {
                $paths = $paths | Where-Object { [System.IO.Path]::GetExtension($_).ToLowerInvariant() -eq ".docx" }
            }
            $text = Get-SourceText $word $paths
            if ($text) { $textsByDoc[$docId] = $text }
        }
    }
} finally {
    if ($word) {
        try { $word.Quit() | Out-Null } catch {}
    }
}

$extracts = New-Object System.Collections.Generic.List[object]
$seen = @{}
foreach ($item in $segments) {
    $segment = $item.Segment
    if ($seen.ContainsKey($segment)) { continue }
    $seen[$segment] = $true
    $extract = Get-ExtractForBasis $segment $item.Context $textsByDoc
    if ($extract -and $extract.content.Length -gt 0) {
        $extracts.Add($extract)
    }
}

$json = $extracts | ConvertTo-Json -Depth 5
$content = "const LEGAL_BASIS_EXTRACTS = $json;`n"
[System.IO.File]::WriteAllText($outputPath, $content, [System.Text.UTF8Encoding]::new($false))

Write-Output "Generated $($extracts.Count) legal basis extracts at $outputPath"
Write-Output "Scanned $($segments.Count) basis segments, $($neededDocs.Count) referenced docs, $($textsByDoc.Count) readable local docs."
