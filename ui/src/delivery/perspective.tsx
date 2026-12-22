import { ClipboardTextIcon } from '@phosphor-icons/react';
import { definePerspective } from '../Workbench';
import { Delivery } from './Delivery';
import { language } from './words';

export const delivery = definePerspective({
  id: 'delivery',
  label: language() === 'zh' ? '交付报告' : 'Delivery report',
  icon: <ClipboardTextIcon size={15} className="hidden sm:block" aria-hidden />,
  render: ({ ws, search }) => <Delivery key={ws} ws={ws} at={search.at} />,
});
