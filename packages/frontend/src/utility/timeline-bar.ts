/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { instance } from '@/instance.js';
import { prefer } from '@/preferences.js';
import { i18n } from '@/i18n.js';
import { antennasCache, favoritedChannelsCache, userListsCache } from '@/cache.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { basicTimelineIconClass, basicTimelineLabel, basicTimelineTypes, isAvailableBasicTimeline, isBasicTimeline } from '@/timelines.js';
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

/**
 * 表示するタイムラインバーの並び。
 * ユーザーが保存した並びがあっても、管理者が指定したデフォルトチャンネルのうち
 * 「並びに無く、かつユーザーが削除していない」ものは追加する。
 * 追加する位置は、メニューボタン(リスト/アンテナ/チャンネル)の直前。
 */
// ロールなどで閲覧できないタイムラインは、バーにも編集画面にも出さない
export function filterAvailableTimelineBarItems(items: TimelineBarItem[]): TimelineBarItem[] {
	return items.filter(i => !isBasicTimeline(i.type) || isAvailableBasicTimeline(i.type));
}

export function getTimelineBarItems(): TimelineBarItem[] {
	return filterAvailableTimelineBarItems(getTimelineBarItemsRaw());
}

function getTimelineBarItemsRaw(): TimelineBarItem[] {
	const saved = prefer.r.timelineBar.value;
	if (saved == null) return getDefaultTimelineBarItems();

	const present = new Set(saved.filter(i => i.type === 'channel').map(i => i.targetId));
	const dismissed = new Set(prefer.r.timelineBarDismissedChannels.value);
	const missing: TimelineBarItem[] = (instance.defaultTimelineBarChannels ?? [])
		.filter(c => !present.has(c.channelId) && !dismissed.has(c.channelId))
		.map(c => ({ type: 'channel' as const, targetId: c.channelId, icon: c.icon }));
	if (missing.length === 0) return saved;

	const firstMenu = saved.findIndex(i => isTimelineBarMenuType(i.type));
	const at = firstMenu === -1 ? saved.length : firstMenu;
	return [...saved.slice(0, at), ...missing, ...saved.slice(at)];
}

/**
 * 保存する並びの中に無い管理者のデフォルトチャンネルを、「ユーザーが削除したもの」として記録する値。
 */
export function computeDismissedDefaultChannels(items: TimelineBarItem[]): string[] {
	const present = new Set(items.filter(i => i.type === 'channel').map(i => i.targetId));
	return (instance.defaultTimelineBarChannels ?? [])
		.map(c => c.channelId)
		.filter(id => !present.has(id));
}

export type TimelineBarTargetCandidate = { id: string; name: string };

/**
 * タイムラインバーに置けるリスト・アンテナ・チャンネルの候補。
 * チャンネルは、お気に入り・フォロー中・自分が作成したもの(featured を含めるかは includeFeatured)。
 */
export async function fetchTimelineBarTargetCandidates(type: TimelineBarTargetType, opts: { includeFeatured?: boolean } = {}): Promise<TimelineBarTargetCandidate[]> {
	switch (type) {
		case 'list': {
			return (await userListsCache.fetch()).map(l => ({ id: l.id, name: l.name }));
		}
		case 'antenna': {
			return (await antennasCache.fetch()).map(a => ({ id: a.id, name: a.name }));
		}
		case 'channel': {
			const results = await Promise.all([
				favoritedChannelsCache.fetch(),
				misskeyApi('channels/followed', { limit: 100 }),
				misskeyApi('channels/owned', { limit: 100 }),
				opts.includeFeatured ? misskeyApi('channels/featured', {}) : [],
			]);
			const channels = new Map<string, string>();
			for (const list of results) {
				for (const c of list) channels.set(c.id, c.name);
			}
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
