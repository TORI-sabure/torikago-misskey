/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// タイムラインバーのアイコンとして選べる Tabler Icons の一覧。
// `ti-xxx` の形で書いておくと、アイコンサブセットのスキャン対象になる (packages/icons-subsetter)。
export const timelineBarIconNames = [
	// 基本
	'ti-star', 'ti-star-filled', 'ti-heart', 'ti-heart-filled', 'ti-bookmark', 'ti-flag', 'ti-pin', 'ti-bell', 'ti-bolt', 'ti-flame',
	'ti-sparkles', 'ti-rocket', 'ti-trophy', 'ti-medal', 'ti-crown', 'ti-diamond', 'ti-gift', 'ti-cake', 'ti-confetti', 'ti-balloon',
	// 一覧・整理
	'ti-list', 'ti-list-details', 'ti-checklist', 'ti-tag', 'ti-tags', 'ti-hash', 'ti-at', 'ti-filter', 'ti-folder', 'ti-archive',
	'ti-category', 'ti-layout-grid', 'ti-apps', 'ti-calendar', 'ti-clock', 'ti-hourglass', 'ti-search', 'ti-eye', 'ti-key', 'ti-lock',
	// コミュニケーション
	'ti-message', 'ti-message-circle', 'ti-messages', 'ti-mail', 'ti-phone', 'ti-speakerphone', 'ti-microphone', 'ti-headphones', 'ti-broadcast', 'ti-antenna',
	'ti-rss', 'ti-link', 'ti-share', 'ti-world', 'ti-network', 'ti-wifi', 'ti-device-tv', 'ti-device-gamepad', 'ti-device-gamepad-2', 'ti-device-desktop',
	'ti-device-laptop', 'ti-device-mobile', 'ti-code', 'ti-terminal', 'ti-bug', 'ti-cpu', 'ti-database', 'ti-server', 'ti-robot', 'ti-qrcode',
	// 人・表情
	'ti-user', 'ti-users', 'ti-user-circle', 'ti-friends', 'ti-mood-smile', 'ti-mood-happy', 'ti-mood-crazy-happy', 'ti-mood-heart', 'ti-mood-kid', 'ti-mood-cool',
	'ti-ghost', 'ti-alien', 'ti-skull', 'ti-baby-carriage', 'ti-yoga', 'ti-run', 'ti-bike', 'ti-swimming', 'ti-karate', 'ti-barbell',
	// メディア・創作
	'ti-photo', 'ti-camera', 'ti-video', 'ti-movie', 'ti-music', 'ti-playlist', 'ti-palette', 'ti-brush', 'ti-pencil', 'ti-writing',
	'ti-book', 'ti-books', 'ti-news', 'ti-article', 'ti-notebook', 'ti-school', 'ti-certificate', 'ti-language', 'ti-microphone-2', 'ti-guitar-pick',
	// ゲーム・趣味
	'ti-dice', 'ti-puzzle', 'ti-chess', 'ti-cards', 'ti-sword', 'ti-swords', 'ti-shield', 'ti-ball-football', 'ti-ball-basketball', 'ti-ball-baseball',
	'ti-ball-tennis', 'ti-golf', 'ti-target', 'ti-bow', 'ti-wand', 'ti-magnet', 'ti-flask', 'ti-atom', 'ti-dna', 'ti-microscope',
	// 自然・動物
	'ti-sun', 'ti-moon', 'ti-moon-stars', 'ti-cloud', 'ti-snowflake', 'ti-umbrella', 'ti-rainbow', 'ti-wind', 'ti-mountain', 'ti-beach',
	'ti-tent', 'ti-campfire', 'ti-leaf', 'ti-plant', 'ti-flower', 'ti-tree', 'ti-trees', 'ti-paw', 'ti-cat', 'ti-dog',
	'ti-bone', 'ti-fish', 'ti-bird', 'ti-feather', 'ti-planet', 'ti-telescope', 'ti-stars', 'ti-droplet', 'ti-flare', 'ti-ripple',
	// 食べ物・生活
	'ti-coffee', 'ti-cup', 'ti-pizza', 'ti-cookie', 'ti-ice-cream', 'ti-apple', 'ti-carrot', 'ti-beer', 'ti-glass', 'ti-bottle',
	'ti-tools-kitchen-2', 'ti-soup', 'ti-meat', 'ti-egg', 'ti-salad', 'ti-bread', 'ti-candy', 'ti-lemon', 'ti-cheese', 'ti-fish-bone',
	'ti-home', 'ti-building', 'ti-building-store', 'ti-map-pin', 'ti-map', 'ti-compass', 'ti-plane', 'ti-car', 'ti-train', 'ti-ship',
	'ti-shopping-cart', 'ti-shirt', 'ti-hanger', 'ti-wallet', 'ti-coin', 'ti-pill', 'ti-heartbeat', 'ti-stethoscope', 'ti-settings', 'ti-adjustments',
] as const;

export const timelineBarIconClasses: string[] = timelineBarIconNames.map(name => `ti ${name}`);
