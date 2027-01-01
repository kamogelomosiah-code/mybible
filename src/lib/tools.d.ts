export interface ToolsOptions {
  hidden?: string[];
  featured?: string[];
}

export function mountTools(element: HTMLElement, options?: ToolsOptions): Promise<() => void>;
