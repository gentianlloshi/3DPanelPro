import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
class RO { observe(){} unobserve(){} disconnect(){} }
(globalThis as any).ResizeObserver = RO;
(window as any).HTMLElement.prototype.scrollIntoView = () => {};
afterEach(() => { cleanup(); localStorage.clear(); });

