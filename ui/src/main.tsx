import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { delivery } from './delivery/perspective';
import { Workbench } from './Workbench';

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root');

createRoot(root).render(
  <StrictMode>
    <Workbench perspectives={[delivery]} />
  </StrictMode>,
);
