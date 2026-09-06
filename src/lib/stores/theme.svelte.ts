import { browser } from '$app/environment';
import { THEMES, type Theme } from '$lib/domain/types';

const KEY = 'wb-theme';

function initial(): Theme {
	if (!browser) return 'glass-dark';
	const attr = document.documentElement.getAttribute('data-theme');
	return (THEMES as readonly string[]).includes(attr ?? '') ? (attr as Theme) : 'glass-dark';
}

let current = $state<Theme>(initial());

export const theme = {
	get value() {
		return current;
	},
	set(t: Theme) {
		current = t;
		if (!browser) return;
		document.documentElement.setAttribute('data-theme', t);
		try {
			localStorage.setItem(KEY, t);
		} catch {
			/* private mode */
		}
	}
};
