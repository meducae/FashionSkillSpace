declare module "gltf-validator" {
  interface Message { code: string; severity: 0 | 1 | 2 | 3; message: string; pointer?: string }
  export function validateBytes(input: Uint8Array, options: {
    maxIssues: number; format: "glb" | "gltf"; writeTimestamp: boolean;
    onlyIssues?: string[]; ignoredIssues?: string[];
  }): Promise<{ issues: {
    numErrors: number; numWarnings: number; numInfos: number; numHints: number;
    messages: Message[]; truncated: boolean;
  } }>;
}
