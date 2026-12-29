import { render } from 'preact';
import { App } from './app.tsx';
import './stil.css';

const wurzel = document.getElementById('app');
if (!wurzel) throw new Error('Element #app fehlt');
render(<App />, wurzel);
