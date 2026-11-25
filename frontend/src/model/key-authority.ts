export interface KeyAuthorityReference {
  id: string;
  oci: string | null;
}
export interface AssignedKey {
  keyId: string;
  generation: number;
  authorities: KeyAuthorityReference[];
}
