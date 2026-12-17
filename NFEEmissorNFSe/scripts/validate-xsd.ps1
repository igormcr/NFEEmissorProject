$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$schemaRoot = Join-Path $projectRoot "schemas\national-v1.01"
$schemaPath = Join-Path $schemaRoot "DPS_v1.01.xsd"
$fixturePath = Join-Path ([System.IO.Path]::GetTempPath()) ("nfse-dps-fixture-" + [guid]::NewGuid().ToString("N") + ".xml")
$signatureSchemaPath = Join-Path ([System.IO.Path]::GetTempPath()) ("nfse-xmldsig-schema-" + [guid]::NewGuid().ToString("N") + ".xsd")

try {
    & node (Join-Path $projectRoot "dist\cli.js") $fixturePath
    if ($LASTEXITCODE -ne 0) {
        throw "Could not generate the signed DPS test fixture"
    }

    $schemas = [System.Xml.Schema.XmlSchemaSet]::new()
    $schemas.XmlResolver = [System.Xml.XmlUrlResolver]::new()
    $signatureSchema = [System.IO.File]::ReadAllText((Join-Path $schemaRoot "xmldsig-core-schema.xsd"))
    $signatureSchema = [System.Text.RegularExpressions.Regex]::Replace($signatureSchema, '(?s)<!DOCTYPE schema.*?\]>\s*', "")
    [System.IO.File]::WriteAllText($signatureSchemaPath, $signatureSchema, [System.Text.UTF8Encoding]::new($false))
    [void]$schemas.Add(
        "http://www.w3.org/2000/09/xmldsig#",
        $signatureSchemaPath
    )
    [void]$schemas.Add("http://www.sped.fazenda.gov.br/nfse", $schemaPath)
    $schemas.Compile()

    $validationErrors = [System.Collections.Generic.List[string]]::new()
    $settings = [System.Xml.XmlReaderSettings]::new()
    $settings.ValidationType = [System.Xml.ValidationType]::Schema
    $settings.Schemas = $schemas
    $settings.ValidationFlags = [System.Xml.Schema.XmlSchemaValidationFlags]::ReportValidationWarnings
    $handler = [System.Xml.Schema.ValidationEventHandler] {
        param($sender, $eventArgs)
        $validationErrors.Add($eventArgs.Message)
    }
    $settings.add_ValidationEventHandler($handler)

    $reader = [System.Xml.XmlReader]::Create($fixturePath, $settings)
    try {
        while ($reader.Read()) { }
    }
    finally {
        $reader.Dispose()
    }

    if ($validationErrors.Count -gt 0) {
        throw ($validationErrors -join [Environment]::NewLine)
    }

    Write-Output "Signed DPS fixture validates against schemas/national-v1.01/DPS_v1.01.xsd"
}
finally {
    if (Test-Path -LiteralPath $fixturePath) {
        Remove-Item -LiteralPath $fixturePath -Force
    }
    if (Test-Path -LiteralPath $signatureSchemaPath) {
        Remove-Item -LiteralPath $signatureSchemaPath -Force
    }
}
