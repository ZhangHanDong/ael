// The perspectives: one row under the top bar, every way of looking at the workspace by its full
// name. Document is the whole spec, or an entity's spec from its agent context; Document and System
// map keep the reader's place between them; Agent context is what an agent is told about the
// entity the reader is on. On a phone the row scrolls sideways on its own, never the window.
import { BookOpenIcon, CodeIcon } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { staticDemo } from '../ael/api';
import { carried, shellSearch } from '../ael/search';
import { useScope } from '../atoms';
import { atPerspective, useWorkbenchPerspectives } from '../Workbench';
import type { Subject } from './Explorer';

/** Only the page a link leads to is current: the router's own match is by prefix. */
const EXACT = { exact: true, includeSearch: true } as const;

/** The row's height under the 40px top bar. */
export const PERSPECTIVES = 36;

const TAB =
  't-label inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 focus-inset sm:px-2.5 pointer-coarse:h-9';
const tab = (current: boolean) =>
  `${TAB} ${current ? 'bg-invert text-on-invert' : 'text-secondary hover:bg-selection hover:text-ink'}`;

export function Perspectives({
  subject,
  context,
  entity,
  findings,
}: {
  subject: Subject;
  /** The entity page shows its agent context. */
  context: boolean;
  /** The entity the reader is on: the page's, else the document's or the map's place. */
  entity?: string;
  /** Unwaived findings: Health check names them when there are any. */
  findings?: number;
}) {
  const { ws } = useScope();
  const extraPerspectives = useWorkbenchPerspectives();
  const keep = (prev: unknown) => carried(shellSearch.parse(prev));
  const row = useRef<HTMLDivElement>(null);
  const system = (view: string) => subject.kind === 'system' && subject.view === view;
  const onEntity = subject.kind === 'entity';

  // A wider fallback font can scroll the row before the web font arrives.
  // Recheck the available space on a tab change or reflow, never on a swipe.
  const selected = subject.kind === 'system' ? subject.view : context ? 'context' : subject.kind;
  useLayoutEffect(() => {
    void selected;
    const el = row.current;
    const current = el?.querySelector<HTMLElement>('[aria-current]');
    if (el === null || current === null || current === undefined) return;
    const reveal = () => {
      const end = current.offsetLeft + current.offsetWidth;
      if (end <= el.clientWidth) el.scrollLeft = 0;
      else if (current.offsetLeft < el.scrollLeft) el.scrollLeft = current.offsetLeft - 16;
      else if (end > el.clientWidth + el.scrollLeft) el.scrollLeft = end - el.clientWidth + 16;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    observer.observe(current);
    return () => observer.disconnect();
  }, [selected]);

  const item = (label: string, current: boolean, link: (className: string) => ReactNode) => (
    <span key={label} className="contents">
      {link(tab(current))}
    </span>
  );
  const extra = (p: (typeof extraPerspectives)[number]) =>
    item(p.label, system(p.id), (className) => (
      <Link
        activeOptions={EXACT}
        to="/w/$ws"
        params={{ ws }}
        search={(prev) => atPerspective(shellSearch.parse(prev), p, entity)}
        aria-current={system(p.id) ? 'page' : undefined}
        className={className}
      >
        {p.icon}
        {p.label}
      </Link>
    ));
  return (
    <div
      className="flex items-center border-resting border-b bg-panel px-1 sm:gap-1 sm:px-2"
      style={{ height: PERSPECTIVES }}
    >
      <nav
        ref={row}
        aria-label="Perspectives"
        className="relative flex min-w-0 flex-1 items-center overflow-x-auto [--fade-size:8px] sm:gap-1"
      >
        {item('System map', system('graph'), (className) => (
          <Link
            activeOptions={EXACT}
            to="/w/$ws"
            params={{ ws }}
            search={(prev) => {
              const search = shellSearch.parse(prev);
              return {
                ...carried(search),
                scope: search.scope,
                view: 'graph' as const,
                at: entity,
              };
            }}
            aria-current={system('graph') ? 'page' : undefined}
            className={className}
          >
            System map
          </Link>
        ))}
        {item('Evidence × Coverage', subject.kind === 'assurance', (className) => (
          <Link
            activeOptions={EXACT}
            to="/w/$ws/assurance"
            params={{ ws }}
            search={keep}
            aria-current={subject.kind === 'assurance' ? 'page' : undefined}
            aria-label="Evidence × Coverage"
            className={className}
          >
            Evidence × Coverage
          </Link>
        ))}
        {/* Keep the report and its evidence together, including on a 360px screen. */}
        {extraPerspectives.filter((p) => p.id === 'delivery').map(extra)}
        {item('Overview', system('overview'), (className) => (
          <Link
            activeOptions={EXACT}
            to="/w/$ws"
            params={{ ws }}
            search={(prev) => ({ ...keep(prev), view: 'overview' as const })}
            aria-current={system('overview') ? 'page' : undefined}
            className={className}
          >
            Overview
          </Link>
        ))}
        {item('Document', system('read') || (onEntity && !context), (className) =>
          onEntity && context ? (
            <Link
              activeOptions={EXACT}
              to="."
              search={(prev) => ({ ...shellSearch.parse(prev), view: undefined })}
              resetScroll={false}
              className={className}
            >
              Document
            </Link>
          ) : (
            <Link
              activeOptions={EXACT}
              to="/w/$ws"
              params={{ ws }}
              search={(prev) => ({ ...keep(prev), view: 'read' as const, at: entity })}
              // An entity's spec is a page of the document this leads to.
              aria-current={system('read') ? 'page' : onEntity ? 'true' : undefined}
              className={className}
            >
              Document
            </Link>
          ),
        )}
        {item('Health check', subject.kind === 'check', (className) => (
          <Link
            activeOptions={EXACT}
            to="/w/$ws/check"
            params={{ ws }}
            search={keep}
            aria-current={subject.kind === 'check' ? 'page' : undefined}
            className={className}
          >
            Health check
            {findings !== undefined && findings > 0 && (
              <span className="t-note tabular-nums">{findings}</span>
            )}
          </Link>
        ))}
        {item('.ael', system('spec'), (className) => (
          <Link
            activeOptions={EXACT}
            to="/w/$ws"
            params={{ ws }}
            search={(prev) => ({
              ...keep(prev),
              view: 'spec' as const,
              at: entity,
            })}
            aria-current={system('spec') ? 'page' : undefined}
            className={className}
          >
            <CodeIcon size={14} aria-hidden />
            .ael
          </Link>
        ))}
        {extraPerspectives.filter((p) => p.id !== 'delivery').map(extra)}
        {/* A snapshot has no Git history: the revision diff is a dead end there. */}
        {!staticDemo &&
          item('Revision diff', subject.kind === 'change', (className) => (
            <Link
              activeOptions={EXACT}
              to="/w/$ws/change"
              params={{ ws }}
              search={keep}
              aria-current={subject.kind === 'change' ? 'page' : undefined}
              className={className}
            >
              Revision diff
            </Link>
          ))}
        {/* An agent context is of an entity: the tab is there only while the reader is on one. */}
        {entity !== undefined &&
          item('Agent context', onEntity && context, (className) => (
            <Link
              activeOptions={EXACT}
              to="/w/$ws/e/$key"
              params={{ ws, key: entity }}
              search={(prev) => ({ ...keep(prev), view: 'context' as const })}
              aria-current={onEntity && context ? 'page' : undefined}
              className={className}
            >
              Agent context
            </Link>
          ))}
      </nav>
      {staticDemo && import.meta.env.VITE_STATIC_DOCS === '1' && (
        <a
          href={`${import.meta.env.BASE_URL}docs/`}
          className={`${tab(false)} min-w-7 justify-center`}
          aria-label="Evidence × Coverage docs"
        >
          <BookOpenIcon size={15} aria-hidden />
          <span className="hidden sm:inline">Docs</span>
        </a>
      )}
    </div>
  );
}
