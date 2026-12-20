/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { instance } from '@/instance.js';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';
import { antennasCache, favoritedChannelsCache, userListsCache } from '@/cache.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { basicTimelineIconClass, basicTimelineLabel, basicTimelineTypes, isBasicTimeline } from '@/timelines.js';
import type { BasicTimelineType } from '@/timelines.js';

// 「リスト」「アンテナ」「チャンネル」の一覧を開くメニューボタン
export const timelineBarMenuTypes = ['lists', 'antennas', 'channels'] as const;
export type TimelineBarMenuType = typeof timelineBarMenuTypes[number];

// ユーザーが作成した(または選んだ)特定のリスト・アンテナ・チャンネル
export const timelineBarTargetTypes = ['list', 'antenna', 'channel'] as const;
export type TimelineBarTargetType = typeof timelineBarTargetTypes[number];

export type TimelineBarItemType = BasicTimelineType | TimelineBarMenuType | TimelineBarTargetType;

export type TimelineBarItem = {
	type: TimelineBarItemType;
	/** list / antenna / channel の ID */
	targetId?: string;
	/** list / antenna / channel のアイコン (Tabler Icons のクラス名) */
	icon?: string;
};

export type TimelineBarTargetNames = Record<TimelineBarTargetType, Record<string, string>>;

export function isTimelineBarMenuType(type: string): type is TimelineBarMenuType {
	return (timelineBarMenuTypes as readonly string[]).includes(type);
}

export function isTimelineBarTargetType(type: string): type is TimelineBarTargetType {
	return (timelineBarTargetTypes as readonly string[]).includes(type);
}

export function timelineBarDefaultIcon(type: TimelineBarItemType): string {
	if (isBasicTimeline(type)) return basicTimelineIconClass(type);
	switch (type) {
		case 'lists': return 'ti ti-list';
		case 'antennas': return 'ti ti-antenna';
		case 'channels': return 'ti ti-device-tv';
		case 'list': return 'ti ti-list';
		case 'antenna': return 'ti ti-antenna';
		case 'channel': return 'ti ti-device-tv';
	}
}

export function timelineBarMenuTitle(type: TimelineBarMenuType): string {
	switch (type) {
		case 'lists': return i18n.ts.lists;
		case 'antennas': return i18n.ts.antennas;
		case 'channels': return i18n.ts.channel;
	}
}

export function timelineBarTypeTitle(type: TimelineBarItemType): string {
	if (isBasicTimeline(type)) return basicTimelineLabel(type);
	if (isTimelineBarMenuType(type)) return timelineBarMenuTitle(type);
	switch (type) {
		case 'list': return i18n.ts.lists;
		case 'antenna': return i18n.ts.antennas;
		case 'channel': return i18n.ts.channel;
	}
}

/**
 * ユーザーが入力したアイコン名を Tabler Icons のクラス名("ti ti-xxx")に揃える。
 * `star` / `ti-star` / `ti ti-star` のいずれの書き方も受け付ける。不正な値は null。
 */
export function normalizeTablerIcon(input: string): string | null {
	const name = input.trim().replace(/^ti\s+/, '').replace(/^ti-/, '');
	if (!/^[a-z0-9-]+$/.test(name)) return null;
	return `ti ti-${name}`;
}

/**
 * ユーザーがタイムラインバーを編集していないときの並び。
 * 従来のバー(ピン留めしたリスト → 基本のタイムライン → リスト/アンテナ/チャンネルのメニュー)に、
 * サーバー管理者が指定したデフォルトチャンネルを加えたもの。
 */
export function getDefaultTimelineBarItems(): TimelineBarItem[] {
	return [
		...prefer.r.pinnedUserLists.value.map(l => ({ type: 'list' as const, targetId: l.id, icon: 'ti ti-star' })),
		...basicTimelineTypes.map(type => ({ type })),
		...(instance.defaultTimelineBarChannels ?? []).map(c => ({ type: 'channel' as const, targetId: c.channelId, icon: c.icon })),
		...timelineBarMenuTypes.map(type => ({ type })),
	];
}

export function getTimelineBarItems(): TimelineBarItem[] {
	return prefer.r.timelineBar.value ?? getDefaultTimelineBarItems();
}

/**
 * タイムラインバーに追加できる(まだ持っていない)リスト・アンテナ・チャンネルの候補。
 */
export async function fetchTimelineBarTargetCandidates(type: TimelineBarTargetType): Promise<{ id: string; name: string }[]> {
	switch (type) {
		case 'list': {
			return (await userListsCache.fetch()).map(l => ({ id: l.id, name: l.name }));
		}
		case 'antenna': {
			return (await antennasCache.fetch()).map(a => ({ id: a.id, name: a.name }));
		}
		case 'channel': {
			const [favorites, owned] = await Promise.all([
				favoritedChannelsCache.fetch(),
				misskeyApi('channels/owned', { limit: 100 }),
			]);
			const channels = new Map<string, string>();
			for (const c of [...favorites, ...owned]) channels.set(c.id, c.name);
			return [...channels].map(([id, name]) => ({ id, name }));
		}
	}
}

/**
 * items に含まれるリスト・アンテナ・チャンネルの名前を取得する。
 * 存在しない(削除済みなど)ものは結果に含まれない。
 */
export async function fetchTimelineBarTargetNames(items: TimelineBarItem[]): Promise<TimelineBarTargetNames> {
	const names: TimelineBarTargetNames = { list: {}, antenna: {}, channel: {} };
	const has = (type: TimelineBarTargetType) => items.some(i => i.type === type && i.targetId != null);

	await Promise.all([
		has('list') ? userListsCache.fetch().then(lists => {
			for (const l of lists) names.list[l.id] = l.name;
		}).catch(() => {}) : null,
		has('antenna') ? antennasCache.fetch().then(antennas => {
			for (const a of antennas) names.antenna[a.id] = a.name;
		}).catch(() => {}) : null,
		has('channel') ? (async () => {
			const favorites = await favoritedChannelsCache.fetch().catch(() => []);
			for (const c of favorites) names.channel[c.id] = c.name;

			// お気に入りにないチャンネル(デフォルトチャンネルなど)は個別に取得する
			const missing = items
				.filter(i => i.type === 'channel' && i.targetId != null && names.channel[i.targetId] == null)
				.map(i => i.targetId as string);
			await Promise.all([...new Set(missing)].map(channelId =>
				misskeyApi('channels/show', { channelId }).then(c => {
					names.channel[c.id] = c.name;
				}).catch(() => {}),
			));
		})() : null,
	]);

	return names;
}
