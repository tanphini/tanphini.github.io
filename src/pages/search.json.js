import { ALL } from '../site.js';
export function GET() {
  return new Response(JSON.stringify(ALL.map(({ title, url, text }) => ({ title, url, text: text.slice(0, 3000) }))), { headers: { 'Content-Type': 'application/json' } });
}
