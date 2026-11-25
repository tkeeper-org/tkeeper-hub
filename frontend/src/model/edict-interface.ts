export interface EdictWireParameter {
  name: string;
  type: string;
}
export interface EdictAccount {
  name: string;
  signer: boolean;
  writable: boolean;
  address: string;
}
export interface EdictMethodDraft {
  name: string;
  parameters: EdictWireParameter[];
  returns: string;
  properties: string;
  discriminator: string;
  accounts: EdictAccount[];
}
export interface EdictWireShape {
  name: string;
  arguments: EdictWireShape[];
  dimensions: string[];
  optional: boolean;
}
export interface EdictWireStruct {
  name: string;
  fields: EdictWireParameter[];
}

export interface EdictInterfaceDraft {
  name: string;
  address: string;
  methods: EdictMethodDraft[];
  structs: EdictWireStruct[];
}
