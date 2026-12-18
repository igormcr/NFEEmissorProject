import type { CertificateInfo, Client } from '@/types/nfe';

export function getMissingFiscalProfileFields(client: Client): string[] {
    const missing: string[] = [];
    if (!client.municipalRegistration?.trim()) missing.push('inscrição municipal');
    if (!/^\d{7}$/.test(client.address?.codigoMunicipio ?? '')) missing.push('código IBGE do município');
    if (!client.nfseSerie?.trim()) missing.push('série da DPS');
    if (!client.regimeSimplesNacional?.trim()) missing.push('regime do Simples Nacional');
    if (!client.regimeEspecialTributacao?.trim()) missing.push('regime especial de tributação');
    return missing;
}

export function getEmitterCertificate(client: Client, certificates: CertificateInfo[]): CertificateInfo | null {
    return certificates.find((certificate) => certificate.id === client.certificateId)
        ?? certificates.find((certificate) => certificate.clientId === client.id)
        ?? null;
}

export function isValidCnpj(value: string): boolean {
    const cnpj = value.replace(/\D/g, '');
    if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

    const calculateDigit = (base: string, weights: number[]) => {
        const sum = [...base].reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
        const remainder = sum % 11;
        return remainder < 2 ? 0 : 11 - remainder;
    };

    const firstDigit = calculateDigit(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    const secondDigit = calculateDigit(cnpj.slice(0, 12) + firstDigit, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    return cnpj.endsWith(`${firstDigit}${secondDigit}`);
}

export function isValidCpfOrCnpj(value: string): boolean {
    const digits = value.replace(/\D/g, '');
    if (digits.length === 14) return isValidCnpj(digits);
    if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

    const calculateDigit = (base: string, initialWeight: number) => {
        const sum = [...base].reduce(
            (total, digit, index) => total + Number(digit) * (initialWeight - index),
            0,
        );
        const remainder = (sum * 10) % 11;
        return remainder === 10 ? 0 : remainder;
    };

    const firstDigit = calculateDigit(digits.slice(0, 9), 10);
    const secondDigit = calculateDigit(digits.slice(0, 9) + firstDigit, 11);
    return digits.endsWith(`${firstDigit}${secondDigit}`);
}

export function formatCnpj(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    return digits
        .replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2');
}

export function formatCpfOrCnpj(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    if (digits.length <= 11) {
        return digits
            .replace(/^(\d{3})(\d)/, '$1.$2')
            .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
            .replace(/\.(\d{3})(\d)/, '.$1-$2');
    }
    return formatCnpj(digits);
}

export function formatCep(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    return digits.replace(/^(\d{5})(\d)/, '$1-$2');
}
