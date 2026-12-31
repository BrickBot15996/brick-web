import type { ModuleDef } from '../types';
import { coverageApi } from './data/api';
import { coverageRoutes } from './routes';

const coverage: ModuleDef = { id: 'coverage', built: true, routes: coverageRoutes, search: (q) => coverageApi.search(q) };
export default coverage;
