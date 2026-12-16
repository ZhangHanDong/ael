import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { checkQuery, staticDemo } from '../../ael/api';
import { carried, shellSearch } from '../../ael/search';
import { AssurancePanel } from '../../delivery/AssurancePanel';
import { Document, DocumentRow, SubjectHeader } from '../document';
import { ErrorMessage } from '../states';

/** Read the default plan for this workspace. A strict or base comparison belongs to Check. */
export function AssuranceSubject({ ws }: { ws: string }) {
  const { data, error } = useQuery(checkQuery(ws, staticDemo ? {} : { assurance: true }));
  const report = data?.status === 'evaluated' ? data.assurance : undefined;
  return (
    <Document label="Evidence × Coverage">
      <DocumentRow
        main={
          <div className="flex flex-col gap-4">
            <SubjectHeader title="Evidence × Coverage" />
            {error ? (
              <ErrorMessage error={error} />
            ) : !data ? (
              <p className="t-note">Reading the verification plan…</p>
            ) : report ? (
              <AssurancePanel key={ws + report.revision} ws={ws} current={report} standalone />
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="t-body">
                  {data.diagnostics.length
                    ? 'The structural check reported findings and returned no assurance report.'
                    : 'This workspace has no assurance report.'}
                </p>
                <Link
                  to="/w/$ws/check"
                  params={{ ws }}
                  search={(prev) => carried(shellSearch.parse(prev))}
                  className="t-label underline underline-offset-2"
                >
                  {data.diagnostics.length ? 'Review findings' : 'Open Health check'}
                </Link>
              </div>
            )}
          </div>
        }
      />
    </Document>
  );
}
