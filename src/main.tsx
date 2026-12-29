import { render } from 'preact';
import { App } from './app.tsx';
import { aufAndereFensterHoeren } from './daten/kanal.ts';
import './stil.css';

const wurzel = document.getElementById('app');
if (!wurzel) throw new Error('Element #app fehlt');
aufAndereFensterHoeren();
render(<App />, wurzel);
