import './index.css';
import { setupMetrics } from './lib/metrics';

setupMetrics();

if (document.getElementById('root')) {
  void import('./editor');
}
