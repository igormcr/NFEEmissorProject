/**
 * Maps an error message from the NFS-e service to the HTTP status returned
 * to the BFF: true means client input (400), false means upstream/infra error
 * (502). Errors raised by the SEFIN provider are always infrastructure errors,
 * even when the message mentions "invalid" (for example "invalid JSON").
 */
export function clientErrorStatus(message: string): boolean {
    if (/provider/i.test(message)) return false;
    return /required|must be|invalid|positive|between|contain|exceeds|PFX/i.test(message);
}
