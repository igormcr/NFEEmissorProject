from core.masking import mask_text, mask_payload


def test_mask_text_masks_cpf_cnpj_email():
    text = "CPF 123.456.789-00 CNPJ 12.345.678/0001-90 a@b.com"
    masked = mask_text(text)
    assert "123.456.789-00" not in masked
    assert "12.345.678/0001-90" not in masked
    assert "a@b.com" not in masked


def test_mask_payload_removes_sensitive_keys():
    payload = {"nome": "Fulano", "cnpj": "12345678000190", "cfop": "5933"}
    masked = mask_payload(payload)
    assert masked["nome"] == "[REMOVIDO]"
    assert masked["cnpj"] == "[REMOVIDO]"
    assert masked["cfop"] == "5933"
