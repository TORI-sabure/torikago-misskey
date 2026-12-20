/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// タイムラインバーのアイコンとして選べる Tabler Icons の一覧。
// 本家のソースで実際に使われているアイコンだけを入れている(表示が確実なもの)。
// `ti-xxx` の形で書いておくと、アイコンサブセットのスキャン対象になる (packages/icons-subsetter)。
export const timelineBarIconNames = [
	'ti-star', 'ti-heart', 'ti-heart-filled', 'ti-bookmark', 'ti-pin', 'ti-bell', 'ti-bolt', 'ti-sparkles',
	'ti-rocket', 'ti-trophy', 'ti-medal', 'ti-crown', 'ti-cake', 'ti-confetti', 'ti-list', 'ti-checklist',
	'ti-hash', 'ti-at', 'ti-filter', 'ti-folder', 'ti-archive', 'ti-apps', 'ti-calendar', 'ti-clock',
	'ti-search', 'ti-eye', 'ti-key', 'ti-lock', 'ti-message', 'ti-messages', 'ti-mail', 'ti-speakerphone',
	'ti-antenna', 'ti-rss', 'ti-link', 'ti-share', 'ti-world', 'ti-device-tv', 'ti-device-gamepad', 'ti-device-desktop',
	'ti-device-mobile', 'ti-code', 'ti-cpu', 'ti-database', 'ti-server', 'ti-robot', 'ti-qrcode', 'ti-user',
	'ti-users', 'ti-user-circle', 'ti-mood-smile', 'ti-mood-happy', 'ti-ghost', 'ti-photo', 'ti-camera', 'ti-video',
	'ti-movie', 'ti-music', 'ti-palette', 'ti-pencil', 'ti-news', 'ti-notebook', 'ti-dice', 'ti-shield',
	'ti-flask', 'ti-sun', 'ti-moon', 'ti-cloud', 'ti-snowflake', 'ti-leaf', 'ti-feather', 'ti-planet',
	'ti-flare', 'ti-cookie', 'ti-apple', 'ti-home', 'ti-map-pin', 'ti-plane', 'ti-settings', 'ti-adjustments',
] as const;

export const timelineBarIconClasses: string[] = timelineBarIconNames.map(name => `ti ${name}`);
