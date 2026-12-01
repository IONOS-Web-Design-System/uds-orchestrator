import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// R26 (R24 review m-r5): agent-svc (`ionosChatReplyAvailable`), the moderator (the same name) and the guard
// (`scripts/check-small-format.mjs` (j)) switch their R24 chat texts on by parsing ChatBubble's exported signature with
// one regex, `export function ChatBubble\(\{([^}]*)\}`, and finding `shimmer` and `start` among the parameters. A
// signature that parse cannot read (a braced default such as `style = {}`, a non-destructured `props`) turns all three
// off together and silently: the prompts fall back to R8's ChatBubble line and the guard stops checking the exclusive
// chat. This pins the parse on the template itself. DeviceApp's gate is the file's existence, pinned here too.
const IONOS = join(__dirname, '..', '..', 'ionos');
/** The services' parse, verbatim (agent-svc `ionosTemplateParams`, moderator `ionosChatReplyAvailable`). */
const params = (src: string, name: string): string[] | null => {
  const m = src.match(new RegExp(`export function ${name}\\(\\{([^}]*)\\}`));
  return m ? m[1]!.split(',').map((p) => p.trim().split(/[\s=:]/)[0]!).filter(Boolean) : null;
};

describe('the prompt gates read the shipped templates', () => {
  it('ChatBubble: the services\' parse finds shimmer and start among its parameters', () => {
    const got = params(readFileSync(join(IONOS, 'ChatBubble.tsx'), 'utf8'), 'ChatBubble');
    expect(got).not.toBeNull();
    expect(got).toEqual(expect.arrayContaining(['from', 'text', 'maxWidth', 'shimmer', 'start']));
  });

  it('the parse fails closed on the signatures it cannot read', () => {
    expect(params("export function ChatBubble({ from, style = {}, shimmer, start }: P) {}", 'ChatBubble')).not.toContain('start');
    expect(params('export function ChatBubble(props: P) {}', 'ChatBubble')).toBeNull();
    expect(params('export const ChatBubble = ({ shimmer, start }: P) => null;', 'ChatBubble')).toBeNull();
  });

  it('DeviceApp: the file the DeviceApp gates look for exists under ionos/', () => {
    expect(existsSync(join(IONOS, 'DeviceApp.tsx'))).toBe(true);
  });

  // R27 (R21d): agent-svc (`ionosFillLayoutsAvailable`) and the guard ((j)) name the list and dashboard layouts only when
  // the exported AppWindow AND DeviceApp type `layout` with them, read with this parse. A layout typed by an alias, or a
  // signature the parse cannot reach, switches both off together.
  // R29 (m-s3): only the exported signature, to its balanced closing parenthesis (agent-svc `ionosLayoutUnion`, guard (j)).
  const signatureOf = (src: string, name: string): string | null => {
    const head = `export function ${name}(`;
    const start = src.indexOf(head);
    if (start < 0) return null;
    for (let i = start + head.length - 1, depth = 0; i < src.length; i += 1) {
      if (src[i] === '(') depth += 1;
      else if (src[i] === ')' && (depth -= 1) === 0) return src.slice(start, i + 1);
    }
    return null;
  };
  const layouts = (src: string, name: string): string[] | null => {
    const m = signatureOf(src, name)?.match(/\blayout\?:\s*([^;}]+)[;}]/);
    return m ? [...m[1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!) : null;
  };
  it('AppWindow and DeviceApp: the services\' parse finds list and dashboard in their `layout` type', () => {
    for (const name of ['AppWindow', 'DeviceApp']) {
      expect(layouts(readFileSync(join(IONOS, `${name}.tsx`), 'utf8'), name), name).toEqual(expect.arrayContaining(['chat', 'list', 'dashboard']));
    }
  });

  it('the layout parse fails closed on a type it cannot read', () => {
    expect(layouts('export function AppWindow({ layout }: { layout?: AppLayout; }) {}', 'AppWindow')).toEqual([]);
    expect(layouts('export function AppWindow(props: Props) {}', 'AppWindow')).toBeNull();
  });

  // R29 (R26/27 review m-s3): props typed by an alias, then a later `layout?:` in the same file (a helper, a type): the parse
  // reads only the exported signature, so the later declaration never opens the gate.
  it('the layout parse reads only the exported signature', () => {
    const alias = "export function AppWindow({ layout, children }: AppWindowProps) {\n  return null;\n}\nfunction FillGrid({ layout }: { layout?: 'list' | 'dashboard' }) { return null; }\n";
    expect(layouts(alias, 'AppWindow')).toBeNull();
    // the shipped shape: a nested `{}` inside the props type (AppWindow's `device?: … (string & {})`) does not end it early
    const nested = "export function AppWindow({ device, layout }: {\n  device?: boolean | (string & {});\n  layout?: 'fill' | 'chat' | 'list' | 'dashboard';\n}) {\n  return null;\n}\n";
    expect(layouts(nested, 'AppWindow')).toEqual(['fill', 'chat', 'list', 'dashboard']);
  });
});
