interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string;
  readonly VITE_APP_CANONICAL_URL: string;
  readonly VITE_APP_DESCRIPTION: string;
  readonly VITE_DEBUGGER_URL: string;
  readonly VITE_DOCS_URL: string;
  readonly VITE_GITHUB_URL: string;
  readonly VITE_INLINE_TEMPLATES_URL: string;
  readonly VITE_PARTIAL_TEMPLATES_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
