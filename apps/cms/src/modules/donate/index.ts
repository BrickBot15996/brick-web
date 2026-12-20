import type { ModuleDef } from '../types';
import { donateApi } from './data/api';
import { donateRoutes } from './routes';
import './donate.css';

const donate: ModuleDef = { id: 'donate', built: true, routes: donateRoutes, search: (q) => donateApi.search(q) };
export default donate;
