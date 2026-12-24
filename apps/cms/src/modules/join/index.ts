import type { ModuleDef } from '../types';
import { joinRoutes } from './routes';

const join: ModuleDef = { id: 'join', built: true, routes: joinRoutes };
export default join;
