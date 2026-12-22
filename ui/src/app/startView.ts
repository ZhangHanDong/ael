import type { DeliverySnapshot, GraphReport } from '../ael/schema';
import type { ShellSearch } from '../ael/search';

export function prefersMap(search: ShellSearch) {
  return [
    search.view,
    search.open,
    search.overlays,
    search.spot,
    search.ports,
    search.scope,
    search.at,
    search.marks,
    search.spec,
  ].some((field) => field !== undefined);
}

export async function chooseStartView(
  graph: GraphReport,
  local: () => Promise<DeliverySnapshot | null>,
): Promise<'graph' | 'delivery'> {
  if (graph.matches.some(({ impl_binding }) => impl_binding?.obligations?.length))
    return 'delivery';
  const recent = await local();
  return recent?.latest ? 'delivery' : 'graph';
}
