<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 700px; --MI_SPACER-min: 16px; --MI_SPACER-max: 32px;">
		<SearchMarker path="/admin/moderation" :label="i18n.ts.moderation" :keywords="['moderation']" icon="ti ti-shield" :inlining="['serverRules']">
			<div class="_gaps_m">
				<SearchMarker :keywords="['report', 'abuse', 'reason', '通報', '理由']">
					<MkFolder>
						<template #label><SearchLabel>{{ abuseReportReasonsAdminText.label }}</SearchLabel></template>
						<div class="_gaps_s">
							<div>{{ abuseReportReasonsAdminText.caption }}</div>
							<div v-for="(_reason, index) in abuseReportReasons" :key="index" style="display: flex; gap: 8px; align-items: center;">
								<MkInput v-model="abuseReportReasons[index]" style="flex: 1;"/>
								<MkButton danger inline @click="removeAbuseReportReason(index)"><i class="ti ti-x"></i></MkButton>
							</div>
							<MkButton @click="addAbuseReportReason"><i class="ti ti-plus"></i> {{ i18n.ts.add }}</MkButton>
							<MkButton primary :disabled="normalizedAbuseReportReasons.length === 0" @click="saveAbuseReportReasons">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['recommended', 'timeline', 'おすすめ', 'タイムライン']">
					<MkSwitch v-model="enableRecommendedTimeline" @change="onChange_enableRecommendedTimeline">
						<template #label><SearchLabel>{{ recommendedTimelineAdminText.label }}</SearchLabel></template>
						<template #caption><SearchText>{{ recommendedTimelineAdminText.caption }}</SearchText></template>
					</MkSwitch>
					<MkSwitch v-model="collectRecommendedTimelineNotes" style="margin-top: 12px;" @change="onChange_collectRecommendedTimelineNotes">
						<template #label><SearchLabel>{{ recommendedTimelineAdminText.collectLabel }}</SearchLabel></template>
						<template #caption><SearchText>{{ recommendedTimelineAdminText.collectCaption }}</SearchText></template>
					</MkSwitch>
					<MkFolder v-if="enableRecommendedTimeline" style="margin-top: 12px;">
						<template #label>{{ recommendedTimelineAdminText.allowedUsers }}</template>
						<div class="_gaps_s">
							<div>{{ recommendedTimelineAdminText.allowedUsersCaption }}</div>
							<div v-for="userId in recommendedTimelineAllowedUserIds" :key="userId" class="_gaps_s" style="display: flex; align-items: center;">
								<code>{{ userId }}</code>
								<MkButton danger inline @click="removeRecommendedTimelineAllowedUser(userId)"><i class="ti ti-x"></i></MkButton>
							</div>
							<MkButton @click="addRecommendedTimelineAllowedUser"><i class="ti ti-plus"></i> {{ i18n.ts.add }}</MkButton>
							<MkButton primary @click="saveRecommendedTimelineAllowedUsers">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
					<MkFolder v-if="enableRecommendedTimeline || collectRecommendedTimelineNotes" style="margin-top: 12px;">
						<template #label>{{ recommendedTimelineAdminText.forcedWords }}</template>
						<div class="_gaps_s">
							<MkTextarea v-model="recommendedTimelineForcedWords">
								<template #caption>{{ recommendedTimelineAdminText.forcedWordsCaption }}</template>
							</MkTextarea>
							<MkButton primary @click="save_recommendedTimelineForcedWords">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
					<MkFolder v-if="enableRecommendedTimeline || collectRecommendedTimelineNotes" style="margin-top: 12px;">
						<template #label>{{ recommendedTimelineAdminText.advanced }}</template>
						<div class="_gaps_s">
							<div class="_gaps_s">
								<MkInput v-model.number="recommendedSettings.candidatePoolLimit" type="number"><template #label>{{ recommendedTimelineAdminText.candidatePoolLimit }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.candidateScanLimit" type="number"><template #label>{{ recommendedTimelineAdminText.candidateScanLimit }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.snapshotHours" type="number"><template #label>{{ recommendedTimelineAdminText.snapshotHours }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.fallbackMaxAgeDays" type="number"><template #label>{{ recommendedTimelineAdminText.fallbackMaxAgeDays }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.maxNotesPerAuthor" type="number"><template #label>{{ recommendedTimelineAdminText.maxNotesPerAuthor }}</template></MkInput>
							</div>
							<div class="_gaps_s">
								<MkInput v-model.number="recommendedSettings.reactionAffinityPercent" type="number"><template #label>{{ recommendedTimelineAdminText.reactionAffinityPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.followingPercent" type="number"><template #label>{{ recommendedTimelineAdminText.followingPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.unknownPercent" type="number"><template #label>{{ recommendedTimelineAdminText.unknownPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.antennaPercent" type="number"><template #label>{{ antennaPercentText.label }}</template><template #caption>{{ antennaPercentText.caption }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.userListPercent" type="number"><template #label>{{ userListPercentText.label }}</template><template #caption>{{ userListPercentText.caption }}</template></MkInput>
							</div>
							<div class="_gaps_s">
								<MkInput v-model.number="recommendedSettings.qualityPercent" type="number"><template #label>{{ recommendedTimelineAdminText.qualityPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.balancedPercent" type="number"><template #label>{{ recommendedTimelineAdminText.balancedPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.freshPercent" type="number"><template #label>{{ recommendedTimelineAdminText.freshPercent }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.forcedLimit" type="number"><template #label>{{ recommendedTimelineAdminText.forcedLimit }}</template></MkInput>
							</div>
							<div class="_gaps_s">
								<MkInput v-model.number="recommendedSettings.publicBonus" type="number"><template #label>{{ recommendedTimelineAdminText.publicBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.localUserBonus" type="number"><template #label>{{ recommendedTimelineAdminText.localUserBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.followingBonus" type="number"><template #label>{{ recommendedTimelineAdminText.followingBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.reactionAffinityBonus" type="number"><template #label>{{ recommendedTimelineAdminText.reactionAffinityBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.reactionBonus" type="number"><template #label>{{ recommendedTimelineAdminText.reactionBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.boostBonus" type="number"><template #label>{{ recommendedTimelineAdminText.boostBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.sensitivePenalty" type="number"><template #label>{{ recommendedTimelineAdminText.sensitivePenalty }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.botPenalty" type="number"><template #label>{{ recommendedTimelineAdminText.botPenalty }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.negativePenalty" type="number"><template #label>{{ recommendedTimelineAdminText.negativePenalty }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.minimumScore" type="number"><template #label>{{ recommendedTimelineAdminText.minimumScore }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.serverAffinityBonus" type="number"><template #label>{{ recommendedTimelineAdminText.serverAffinityBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.serverDiversityBonus" type="number"><template #label>{{ recommendedTimelineAdminText.serverDiversityBonus }}</template></MkInput>
								<MkInput v-model.number="recommendedSettings.maxServerPercent" type="number"><template #label>{{ recommendedTimelineAdminText.maxServerPercent }}</template></MkInput>
							</div>
							<MkTextarea v-model="recommendedForcedAccounts"><template #label>{{ recommendedTimelineAdminText.forcedAccounts }}</template><template #caption>{{ recommendedTimelineAdminText.accountCaption }}</template></MkTextarea>
							<MkTextarea v-model="recommendedBoostWords"><template #label>{{ recommendedTimelineAdminText.boostWords }}</template></MkTextarea>
							<MkTextarea v-model="recommendedNegativeWords"><template #label>{{ recommendedTimelineAdminText.negativeWords }}</template></MkTextarea>
							<MkTextarea v-model="recommendedNegativeAccounts"><template #label>{{ recommendedTimelineAdminText.negativeAccounts }}</template><template #caption>{{ recommendedTimelineAdminText.accountCaption }}</template></MkTextarea>
							<MkButton primary @click="save_recommendedSettings">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['open', 'registration']">
					<MkSwitch :modelValue="enableRegistration" @update:modelValue="onChange_enableRegistration">
						<template #label><SearchLabel>{{ i18n.ts._serverSettings.openRegistration }}</SearchLabel></template>
						<template #caption>
							<div><SearchText>{{ i18n.ts._serverSettings.thisSettingWillAutomaticallyOffWhenModeratorsInactive }}</SearchText></div>
							<div><i class="ti ti-alert-triangle" style="color: var(--MI_THEME-warn);"></i> <SearchText>{{ i18n.ts._serverSettings.openRegistrationWarning }}</SearchText></div>
						</template>
					</MkSwitch>
				</SearchMarker>

				<SearchMarker :keywords="['email', 'required', 'signup']">
					<MkSwitch v-model="emailRequiredForSignup" @change="onChange_emailRequiredForSignup">
						<template #label><SearchLabel>{{ i18n.ts.emailRequiredForSignup }}</SearchLabel> ({{ i18n.ts.recommended }})</template>
					</MkSwitch>
				</SearchMarker>

				<SearchMarker :keywords="['ugc', 'content', 'visibility', 'visitor', 'guest']">
					<MkSelect v-model="ugcVisibilityForVisitor" :items="ugcVisibilityForVisitorDef" @update:modelValue="onChange_ugcVisibilityForVisitor">
						<template #label><SearchLabel>{{ i18n.ts._serverSettings.userGeneratedContentsVisibilityForVisitor }}</SearchLabel></template>
						<template #caption>
							<div><SearchText>{{ i18n.ts._serverSettings.userGeneratedContentsVisibilityForVisitor_description }}</SearchText></div>
							<div><i class="ti ti-alert-triangle" style="color: var(--MI_THEME-warn);"></i> <SearchText>{{ i18n.ts._serverSettings.userGeneratedContentsVisibilityForVisitor_description2 }}</SearchText></div>
						</template>
					</MkSelect>
				</SearchMarker>

				<SearchMarker :keywords="['hashtag', 'search', 'partial', 'prefix']">
					<MkSwitch v-model="hashtagSearchPartialMatch" @change="onChange_hashtagSearchPartialMatch">
						<template #label><SearchLabel>{{ hashtagSearchAdminText.label }}</SearchLabel></template>
						<template #caption>{{ hashtagSearchAdminText.caption }}</template>
					</MkSwitch>
				</SearchMarker>

				<XServerRules/>

				<SearchMarker :keywords="['preserved', 'usernames']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-lock-star"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.preservedUsernames }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="preservedUsernames">
								<template #caption>{{ i18n.ts.preservedUsernamesDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_preservedUsernames">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['channel', 'call', 'voice']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-phone-call"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts._channel.adminCallTitle }}</SearchLabel></template>

						<div class="_gaps">
							<MkSwitch v-model="channelCallEnabled" @change="onChange_channelCallEnabled">
								<template #label>{{ i18n.ts._channel.adminCallEnabled }}</template>
								<template #caption>{{ i18n.ts._channel.adminCallEnabledDescription }}</template>
							</MkSwitch>
							<MkTextarea v-model="channelCallAllowedChannelIds">
								<template #label>{{ i18n.ts._channel.adminCallAllowedChannels }}</template>
								<template #caption>{{ i18n.ts._channel.adminCallChannelsDescription }}</template>
							</MkTextarea>
							<MkTextarea v-model="channelCallDeniedChannelIds">
								<template #label>{{ i18n.ts._channel.adminCallDeniedChannels }}</template>
								<template #caption>{{ i18n.ts._channel.adminCallChannelsDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_channelCallChannels">{{ i18n.ts.save }}</MkButton>
							<MkButton danger @click="endAllChannelCalls">{{ i18n.ts._channel.adminEndAllCalls }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['sensitive', 'words']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-message-exclamation"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.sensitiveWords }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="sensitiveWords">
								<template #caption>{{ i18n.ts.sensitiveWordsDescription }}<br>{{ i18n.ts.sensitiveWordsDescription2 }}</template>
							</MkTextarea>
							<MkButton primary @click="save_sensitiveWords">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['prohibited', 'words']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-message-x"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.prohibitedWords }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="prohibitedWords">
								<template #caption>{{ i18n.ts.prohibitedWordsDescription }}<br>{{ i18n.ts.prohibitedWordsDescription2 }}</template>
							</MkTextarea>
							<MkButton primary @click="save_prohibitedWords">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['prohibited', 'name', 'user']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-user-x"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.prohibitedWordsForNameOfUser }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="prohibitedWordsForNameOfUser">
								<template #caption>{{ i18n.ts.prohibitedWordsForNameOfUserDescription }}<br>{{ i18n.ts.prohibitedWordsDescription2 }}</template>
							</MkTextarea>
							<MkButton primary @click="save_prohibitedWordsForNameOfUser">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['hidden', 'tags', 'hashtags']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-eye-off"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.hiddenTags }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="hiddenTags">
								<template #caption>{{ i18n.ts.hiddenTagsDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_hiddenTags">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['silenced', 'servers', 'hosts']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-eye-off"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.silencedInstances }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="silencedHosts">
								<template #caption>{{ i18n.ts.silencedInstancesDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_silencedHosts">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['media', 'silenced', 'servers', 'hosts']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-eye-off"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.mediaSilencedInstances }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="mediaSilencedHosts">
								<template #caption>{{ i18n.ts.mediaSilencedInstancesDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_mediaSilencedHosts">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>

				<SearchMarker :keywords="['blocked', 'servers', 'hosts']">
					<MkFolder>
						<template #icon><SearchIcon><i class="ti ti-ban"></i></SearchIcon></template>
						<template #label><SearchLabel>{{ i18n.ts.blockedInstances }}</SearchLabel></template>

						<div class="_gaps">
							<MkTextarea v-model="blockedHosts">
								<template #caption>{{ i18n.ts.blockedInstancesDescription }}</template>
							</MkTextarea>
							<MkButton primary @click="save_blockedHosts">{{ i18n.ts.save }}</MkButton>
						</div>
					</MkFolder>
				</SearchMarker>
			</div>
		</SearchMarker>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue';
import * as Misskey from 'misskey-js';
import XServerRules from './server-rules.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkInput from '@/components/MkInput.vue';
import MkTextarea from '@/components/MkTextarea.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { fetchInstance } from '@/instance.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import MkButton from '@/components/MkButton.vue';
import FormLink from '@/components/form/link.vue';
import MkFolder from '@/components/MkFolder.vue';
import MkSelect from '@/components/MkSelect.vue';

const meta = await misskeyApi('admin/meta');

const enableRegistration = ref(!meta.disableRegistration);
const hashtagSearchPartialMatch = ref(meta.hashtagSearchPartialMatch);
const hashtagSearchAdminTexts: Record<string, { label: string; caption: string }> = {
	'en-US': { label: 'Allow partial match in hashtag search', caption: 'When off, only hashtags that start with the query are found. When on, hashtags containing the query anywhere are also found.' },
	'ja-JP': { label: 'ハッシュタグ検索で部分一致を許可する', caption: 'オフの場合は入力した語で始まるハッシュタグだけを検索します。オンにすると、語を含むハッシュタグも検索します。' },
	'ja-KS': { label: 'ハッシュタグ検索で部分一致もええことにする', caption: 'オフやと打った言葉で始まるタグだけ探すで。オンにしたら、言葉が入っとるタグも探すで。' },
	'ko-KR': { label: '해시태그 검색에서 부분 일치 허용', caption: '끄면 입력한 단어로 시작하는 해시태그만 검색합니다. 켜면 단어를 포함하는 해시태그도 검색합니다.' },
	'zh-CN': { label: '允许标签搜索部分匹配', caption: '关闭时仅搜索以输入内容开头的标签。开启后也会搜索包含输入内容的标签。' },
	'zh-TW': { label: '允許雜湊標籤搜尋部分符合', caption: '關閉時僅搜尋以輸入內容開頭的雜湊標籤。開啟後也會搜尋包含輸入內容的雜湊標籤。' },
};
const hashtagSearchAdminText = hashtagSearchAdminTexts[window.document.documentElement.lang] ?? hashtagSearchAdminTexts['en-US']!;
const emailRequiredForSignup = ref(meta.emailRequiredForSignup);
const {
	model: ugcVisibilityForVisitor,
	def: ugcVisibilityForVisitorDef,
} = useMkSelect({
	items: [
		{ label: i18n.ts._serverSettings._userGeneratedContentsVisibilityForVisitor.all, value: 'all' },
		{ label: i18n.ts._serverSettings._userGeneratedContentsVisibilityForVisitor.localOnly, value: 'local' },
		{ label: i18n.ts._serverSettings._userGeneratedContentsVisibilityForVisitor.none, value: 'none' },
	],
	initialValue: meta.ugcVisibilityForVisitor,
});
const sensitiveWords = ref(meta.sensitiveWords.join('\n'));
const channelCallEnabled = ref(meta.channelCallEnabled);
const channelCallAllowedChannelIds = ref(meta.channelCallAllowedChannelIds.join('\n'));
const channelCallDeniedChannelIds = ref(meta.channelCallDeniedChannelIds.join('\n'));
const prohibitedWords = ref(meta.prohibitedWords.join('\n'));
const prohibitedWordsForNameOfUser = ref(meta.prohibitedWordsForNameOfUser.join('\n'));
const hiddenTags = ref(meta.hiddenTags.join('\n'));
const preservedUsernames = ref(meta.preservedUsernames.join('\n'));
const blockedHosts = ref(meta.blockedHosts.join('\n'));
const silencedHosts = ref(meta.silencedHosts?.join('\n') ?? '');
const mediaSilencedHosts = ref(meta.mediaSilencedHosts.join('\n'));
const abuseReportReasons = ref([...(meta as typeof meta & { abuseReportReasons?: string[] }).abuseReportReasons ?? []]);
const normalizedAbuseReportReasons = computed(() => [...new Set(abuseReportReasons.value.map(reason => reason.trim()).filter(Boolean))]);
const abuseReportReasonsAdminText = {
	label: ({
		'en-US': 'Report reasons',
		'ja-JP': '通報理由',
		'ja-KS': '通報理由',
		'ko-KR': '신고 사유',
		'zh-CN': '举报理由',
		'zh-TW': '檢舉理由',
	} as Record<string, string>)[window.document.documentElement.lang] ?? 'Report reasons',
	caption: ({
		'en-US': 'Reasons that users can select when sending a report. Add, edit, or remove items, then save.',
		'ja-JP': '通報時に選択できる理由です。追加・編集・削除後に保存してください。',
		'ja-KS': '通報するときに選べる理由や。追加・編集・削除したら保存してな。',
		'ko-KR': '사용자가 신고할 때 선택할 수 있는 사유입니다. 추가, 수정 또는 삭제한 뒤 저장하세요.',
		'zh-CN': '用户举报时可选择的理由。添加、编辑或删除后请保存。',
		'zh-TW': '使用者檢舉時可選擇的理由。新增、編輯或刪除後請儲存。',
	} as Record<string, string>)[window.document.documentElement.lang] ?? 'Reasons that users can select when sending a report. Add, edit, or remove items, then save.',
};
const enableRecommendedTimeline = ref((meta as typeof meta & { enableRecommendedTimeline?: boolean }).enableRecommendedTimeline ?? false);
const collectRecommendedTimelineNotes = ref((meta as typeof meta & { collectRecommendedTimelineNotes?: boolean }).collectRecommendedTimelineNotes ?? false);
const recommendedTimelineAllowedUserIds = ref([...(meta as typeof meta & { recommendedTimelineAllowedUserIds?: string[] }).recommendedTimelineAllowedUserIds ?? []]);
const recommendedTimelineForcedWords = ref(((meta as typeof meta & { recommendedTimelineForcedWords?: string[] }).recommendedTimelineForcedWords ?? []).join('\n'));
const recommendedRawSettings: Record<string, unknown> = (meta as typeof meta & { recommendedTimelineSettings?: Record<string, unknown> }).recommendedTimelineSettings ?? {};
const recommendedSettings = ref({
	candidatePoolLimit: typeof recommendedRawSettings.candidatePoolLimit === 'number' ? recommendedRawSettings.candidatePoolLimit : 3000,
	candidateScanLimit: typeof recommendedRawSettings.candidateScanLimit === 'number' ? recommendedRawSettings.candidateScanLimit : 150,
	snapshotHours: typeof recommendedRawSettings.snapshotHours === 'number' ? recommendedRawSettings.snapshotHours : 24,
	fallbackMaxAgeDays: typeof recommendedRawSettings.fallbackMaxAgeDays === 'number' ? recommendedRawSettings.fallbackMaxAgeDays : 90,
	maxNotesPerAuthor: typeof recommendedRawSettings.maxNotesPerAuthor === 'number' ? recommendedRawSettings.maxNotesPerAuthor : 2,
	reactionAffinityPercent: typeof recommendedRawSettings.reactionAffinityPercent === 'number' ? recommendedRawSettings.reactionAffinityPercent : typeof recommendedRawSettings.twoHopPercent === 'number' ? recommendedRawSettings.twoHopPercent : 60,
	followingPercent: typeof recommendedRawSettings.followingPercent === 'number' ? recommendedRawSettings.followingPercent : 20,
	unknownPercent: typeof recommendedRawSettings.unknownPercent === 'number' ? recommendedRawSettings.unknownPercent : 20,
	qualityPercent: typeof recommendedRawSettings.qualityPercent === 'number' ? recommendedRawSettings.qualityPercent : 50,
	balancedPercent: typeof recommendedRawSettings.balancedPercent === 'number' ? recommendedRawSettings.balancedPercent : 30,
	freshPercent: typeof recommendedRawSettings.freshPercent === 'number' ? recommendedRawSettings.freshPercent : 20,
	forcedLimit: typeof recommendedRawSettings.forcedLimit === 'number' ? recommendedRawSettings.forcedLimit : 3,
	publicBonus: typeof recommendedRawSettings.publicBonus === 'number' ? recommendedRawSettings.publicBonus : 2,
	localUserBonus: typeof recommendedRawSettings.localUserBonus === 'number' ? recommendedRawSettings.localUserBonus : 2,
	followingBonus: typeof recommendedRawSettings.followingBonus === 'number' ? recommendedRawSettings.followingBonus : 4,
	reactionAffinityBonus: typeof recommendedRawSettings.reactionAffinityBonus === 'number' ? recommendedRawSettings.reactionAffinityBonus : 5,
	reactionBonus: typeof recommendedRawSettings.reactionBonus === 'number' ? recommendedRawSettings.reactionBonus : 1,
	boostBonus: typeof recommendedRawSettings.boostBonus === 'number' ? recommendedRawSettings.boostBonus : 4,
	sensitivePenalty: typeof recommendedRawSettings.sensitivePenalty === 'number' ? recommendedRawSettings.sensitivePenalty : 6,
	botPenalty: typeof recommendedRawSettings.botPenalty === 'number' ? recommendedRawSettings.botPenalty : 3,
	negativePenalty: typeof recommendedRawSettings.negativePenalty === 'number' ? recommendedRawSettings.negativePenalty : 8,
	minimumScore: typeof recommendedRawSettings.minimumScore === 'number' ? recommendedRawSettings.minimumScore : 0,
	serverAffinityBonus: typeof recommendedRawSettings.serverAffinityBonus === 'number' ? recommendedRawSettings.serverAffinityBonus : 4,
	serverDiversityBonus: typeof recommendedRawSettings.serverDiversityBonus === 'number' ? recommendedRawSettings.serverDiversityBonus : 2,
	maxServerPercent: typeof recommendedRawSettings.maxServerPercent === 'number' ? recommendedRawSettings.maxServerPercent : 40,
	antennaPercent: typeof recommendedRawSettings.antennaPercent === 'number' ? recommendedRawSettings.antennaPercent : 10,
	userListPercent: typeof recommendedRawSettings.userListPercent === 'number' ? recommendedRawSettings.userListPercent : 10,
});
const antennaPercentTexts: Record<string, { label: string; caption: string }> = {
	'en-US': { label: 'Share from the reader\'s own antennas (%)', caption: 'Separate from the three shares above (which add up to 100%). Only notes from accounts that are neither followed nor reacted to often are counted here. 0 turns it off.' },
	'ja-JP': { label: '本人のアンテナ由来の割合（%）', caption: '上の3つの割合（合計100%）とは別枠です。フォロー中・よくリアクションする人以外のアカウントのノートだけが対象です。0でオフになります。' },
};
const antennaPercentText = antennaPercentTexts[window.document.documentElement.lang] ?? antennaPercentTexts['en-US']!;
const userListPercentTexts: Record<string, { label: string; caption: string }> = {
	'en-US': { label: 'Share from the reader\'s own user lists (%)', caption: 'Separate from the three shares above (which add up to 100%), like the antenna share. Only notes from accounts that are neither followed nor reacted to often are counted here. 0 turns it off.' },
	'ja-JP': { label: '本人のリスト由来の割合（%）', caption: 'アンテナと同じく、上の3つの割合（合計100%）とは別枠です。フォロー中・よくリアクションする人以外のアカウントのノートだけが対象です。0でオフになります。' },
};
const userListPercentText = userListPercentTexts[window.document.documentElement.lang] ?? userListPercentTexts['en-US']!;
const recommendedForcedAccounts = ref(Array.isArray(recommendedRawSettings.forcedAccounts) ? recommendedRawSettings.forcedAccounts.join('\n') : '');
const recommendedBoostWords = ref(Array.isArray(recommendedRawSettings.boostWords) ? recommendedRawSettings.boostWords.join('\n') : '');
const recommendedNegativeWords = ref(Array.isArray(recommendedRawSettings.negativeWords) ? recommendedRawSettings.negativeWords.join('\n') : '');
const recommendedNegativeAccounts = ref(Array.isArray(recommendedRawSettings.negativeAccounts) ? recommendedRawSettings.negativeAccounts.join('\n') : '');
type RecommendedAdminText = { label: string; caption: string; collectLabel: string; collectCaption: string; allowedUsers: string; allowedUsersCaption: string; forcedWords: string; forcedWordsCaption: string; advanced: string; candidatePoolLimit: string; candidateScanLimit: string; snapshotHours: string; fallbackMaxAgeDays: string; maxNotesPerAuthor: string; reactionAffinityPercent: string; followingPercent: string; unknownPercent: string; qualityPercent: string; balancedPercent: string; freshPercent: string; forcedLimit: string; publicBonus: string; localUserBonus: string; followingBonus: string; reactionAffinityBonus: string; reactionBonus: string; boostBonus: string; sensitivePenalty: string; botPenalty: string; negativePenalty: string; minimumScore: string; serverAffinityBonus: string; serverDiversityBonus: string; maxServerPercent: string; forcedAccounts: string; boostWords: string; negativeWords: string; negativeAccounts: string; accountCaption: string };
const recommendedAdminDefaultText: RecommendedAdminText = {
	label: 'Enable recommended timeline', caption: 'Controls whether users can open the recommended timeline.', collectLabel: 'Collect notes for recommendations', collectCaption: 'Collects candidates while the timeline is hidden.', allowedUsers: 'Recommended timeline test users', allowedUsersCaption: 'When one or more users are listed, only they can open the recommended timeline. Leave the list empty to allow everyone.', forcedWords: 'Always-recommend words', forcedWordsCaption: 'One plain-text word per line. Visibility, mute, and block rules are never bypassed.', advanced: 'Recommendation settings', candidatePoolLimit: 'Candidate pool size', candidateScanLimit: 'Candidates checked per generation', snapshotHours: 'Snapshot retention (hours)', fallbackMaxAgeDays: 'Maximum fallback age (days)', maxNotesPerAuthor: 'Maximum notes per author', reactionAffinityPercent: 'Frequently-reacted accounts (%)', followingPercent: 'Followed accounts (%)', unknownPercent: 'Unrelated accounts (%)', qualityPercent: 'High-quality slots (%)', balancedPercent: 'Balanced slots (%)', freshPercent: 'Fresh slots (%)', forcedLimit: 'Maximum forced slots', publicBonus: 'Public note bonus', localUserBonus: 'Local account bonus', followingBonus: 'Followed-account note bonus', reactionAffinityBonus: 'Frequently-reacted account bonus', reactionBonus: 'Reaction bonus', boostBonus: 'Boost-word bonus', sensitivePenalty: 'Sensitive file penalty', botPenalty: 'Bot account penalty', negativePenalty: 'Negative rule penalty', minimumScore: 'Minimum recommendation score', serverAffinityBonus: 'Frequently-reacted server bonus (max)', serverDiversityBonus: 'Rare-server bonus (max)', maxServerPercent: 'Maximum share of one server (%, 100 = no limit)', forcedAccounts: 'Always-recommend accounts', boostWords: 'Boost words', negativeWords: 'Negative words', negativeAccounts: 'Negative accounts', accountCaption: 'One account per line: @username or @username@server.example.',
};
const recommendedTimelineAdminTexts: Record<string, Partial<RecommendedAdminText>> = {
	'en-US': { label: 'Enable recommended timeline', caption: 'Controls whether users can open the recommended timeline.', collectLabel: 'Collect notes for recommendations', collectCaption: 'Collects candidates even while the timeline is hidden, so it can be prepared before launch. Public notes and home notes with hashtags are eligible.', forcedWords: 'Always-recommend words', forcedWordsCaption: 'One plain-text word per line. Visibility, mute, and block rules are never bypassed.' },
	'ja-JP': { label: 'おすすめタイムラインを有効にする', caption: 'ユーザーがおすすめタイムラインを開けるかどうかを設定します。', collectLabel: 'おすすめ用のノートを収集する', collectCaption: 'タイムラインを非公開にしたまま候補を収集し、公開前に準備できます。パブリックのノートと、ハッシュタグ付きのホーム公開ノートが対象です。', forcedWords: '必ずおすすめに含めるワード', forcedWordsCaption: '1行に1つ、通常の文字列として指定します。公開範囲・ミュート・ブロックは常に優先されます。' },
	'ja-KS': { label: 'おすすめタイムラインを有効にする', caption: 'みんながおすすめタイムラインを開けるかどうか決めるで。', collectLabel: 'おすすめ用のノートを集める', collectCaption: 'タイムラインをまだ見せんと候補だけ集めて、公開前に準備できるで。パブリックのノートと、ハッシュタグ付きのホーム公開ノートが対象や。', forcedWords: '必ずおすすめに入れる言葉', forcedWordsCaption: '1行に1つずつ書いてな。公開範囲・ミュート・ブロックはいつでも優先やで。' },
	'ko-KR': { label: '추천 타임라인 활성화', caption: '사용자가 추천 타임라인을 열 수 있는지 설정합니다.', collectLabel: '추천용 노트 수집', collectCaption: '타임라인을 숨긴 상태에서도 후보를 수집하여 공개 전에 준비할 수 있습니다. 공개 노트와 해시태그가 있는 홈 노트가 대상입니다.', forcedWords: '항상 추천에 포함할 단어', forcedWordsCaption: '한 줄에 일반 텍스트 하나를 입력하세요. 공개 범위, 뮤트 및 차단 규칙은 항상 우선합니다.' },
	'zh-CN': { label: '启用推荐时间线', caption: '设置用户是否可以打开推荐时间线。', collectLabel: '收集推荐候选笔记', collectCaption: '即使时间线尚未公开也会收集候选，以便提前准备。公开笔记和带有话题标签的首页笔记会被收集。', forcedWords: '始终推荐的词语', forcedWordsCaption: '每行输入一个纯文本词语。可见范围、静音和屏蔽规则始终优先。' },
	'zh-TW': { label: '啟用推薦時間軸', caption: '設定使用者是否可以開啟推薦時間軸。', collectLabel: '收集推薦候選貼文', collectCaption: '即使時間軸尚未公開也會收集候選，以便事先準備。公開貼文及帶有主題標籤的首頁貼文會被收集。', forcedWords: '一律推薦的詞語', forcedWordsCaption: '每行輸入一個純文字詞語。可見範圍、靜音與封鎖規則永遠優先。' },
};
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { allowedUsers: 'おすすめタイムラインの試験利用ユーザー', allowedUsersCaption: '1人以上を登録すると、登録したユーザーだけがおすすめタイムラインを開けます。空欄の場合は全ユーザーが対象です。', advanced: 'おすすめタイムラインの詳細設定', candidatePoolLimit: '候補ノートの保存件数（全体）', candidateScanLimit: '1回に調査する候補数', snapshotHours: '結果スナップショットの保持時間（時間）', maxNotesPerAuthor: '同じ投稿者の最大表示数', reactionAffinityPercent: 'よくリアクションする人の割合（%）', followingPercent: 'フォロー中アカウントの割合（%）', unknownPercent: '関係のないアカウントの割合（%）', qualityPercent: '高スコア投稿の割合（%）', balancedPercent: 'バランス投稿の割合（%）', freshPercent: '新しめの投稿の割合（%）', forcedLimit: '強制表示の最大件数', publicBonus: 'パブリック投稿の加点', sensitivePenalty: 'センシティブファイルの減点', negativePenalty: '減点ルールの減点量', forcedAccounts: '強制表示アカウント', negativeWords: '減点対象ワード', negativeAccounts: '減点対象アカウント', accountCaption: '1行に1アカウント。@username または @username@server.example 形式で指定します。' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { allowedUsers: 'おすすめタイムラインのお試し利用ユーザー', allowedUsersCaption: '1人でも登録したら、登録したユーザーだけがおすすめタイムラインを開けるで。空っぽならみんなが対象や。', advanced: 'おすすめタイムラインの細かい設定', candidatePoolLimit: '候補ノートの保存件数（全体）', candidateScanLimit: '1回に調べる候補数', snapshotHours: '結果の保持時間（時間）', maxNotesPerAuthor: '同じ投稿者を出す最大数', reactionAffinityPercent: 'ようリアクションする人の割合（%）', followingPercent: 'フォロー中アカウントの割合（%）', unknownPercent: '関係ないアカウントの割合（%）', publicBonus: 'パブリック投稿の加点', sensitivePenalty: 'センシティブファイルの減点', negativePenalty: '減点ルールの減点量', forcedAccounts: '強制表示アカウント', negativeWords: '減点対象ワード', negativeAccounts: '減点対象アカウント', accountCaption: '1行に1アカウント。@username か @username@server.example で書いてな。' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { boostBonus: '加点ワードの加点量', boostWords: '加点対象ワード' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { boostBonus: '加点する言葉の加点量', boostWords: '加点対象の言葉' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { boostBonus: '가점 단어 보너스', boostWords: '가점 대상 단어' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { boostBonus: '加分词语的加分值', boostWords: '加分词语' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { boostBonus: '加分詞語的加分值', boostWords: '加分詞語' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { reactionBonus: 'リアクション数の加点量' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { reactionBonus: 'ツッコミ数の加点量' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { reactionBonus: '리액션 수 가점' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { reactionBonus: '回应数量加分值' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { reactionBonus: '回應數量加分值' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { minimumScore: 'おすすめに表示する最低スコア' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { minimumScore: 'おすすめに出す最低スコア' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { minimumScore: '추천에 표시할 최소 점수' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { minimumScore: '推荐显示的最低分数' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { minimumScore: '推薦顯示的最低分數' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { fallbackMaxAgeDays: '候補不足時に遡る最大日数' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { fallbackMaxAgeDays: '候補が足りん時にさかのぼる最大日数' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { fallbackMaxAgeDays: '후보 부족 시 조회할 최대 일수' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { fallbackMaxAgeDays: '候选不足时追溯的最长天数' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { fallbackMaxAgeDays: '候選不足時回溯的最長天數' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { botPenalty: 'Botアカウントの減点量' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { botPenalty: 'Botアカウントの減点量' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { botPenalty: '봇 계정 감점' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { botPenalty: '机器人账号扣分值' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { botPenalty: '機器人帳號扣分值' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { localUserBonus: 'ローカルアカウント投稿の加点量' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { localUserBonus: 'ローカルアカウント投稿の加点量' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { localUserBonus: '로컬 계정 게시물 가점' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { localUserBonus: '本地账号帖子加分值' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { localUserBonus: '本地帳號貼文加分值' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { followingBonus: 'フォロー中アカウント投稿の加点量', reactionAffinityBonus: 'よくリアクションするアカウント投稿の加点量' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { followingBonus: 'フォローしとるアカウント投稿の加点量', reactionAffinityBonus: 'ようリアクションするアカウント投稿の加点量' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { followingBonus: '팔로우 중인 계정 게시물 가점', reactionAffinityBonus: '자주 반응한 계정 게시물 가점' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { followingBonus: '已关注账号帖文加分值', reactionAffinityBonus: '常互动账号帖文加分值' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { followingBonus: '已追蹤帳號貼文加分值', reactionAffinityBonus: '常互動帳號貼文加分值' });
Object.assign(recommendedTimelineAdminTexts['ja-JP']!, { serverAffinityBonus: 'よくリアクションするサーバーの投稿の加点量（最大）', serverDiversityBonus: '候補が少ないサーバーの投稿の加点量（最大）', maxServerPercent: '同じサーバーの投稿の最大割合（%、100で無制限）' });
Object.assign(recommendedTimelineAdminTexts['ja-KS']!, { serverAffinityBonus: 'ようリアクションするサーバーの投稿の加点量（最大）', serverDiversityBonus: '候補が少ないサーバーの投稿の加点量（最大）', maxServerPercent: '同じサーバーの投稿を出す最大割合（%、100で無制限）' });
Object.assign(recommendedTimelineAdminTexts['ko-KR']!, { serverAffinityBonus: '자주 반응한 서버 게시물 가점(최대)', serverDiversityBonus: '후보가 적은 서버 게시물 가점(최대)', maxServerPercent: '동일 서버 게시물의 최대 비율(%, 100은 무제한)' });
Object.assign(recommendedTimelineAdminTexts['zh-CN']!, { serverAffinityBonus: '常互动服务器帖文加分值（最大）', serverDiversityBonus: '候选较少服务器帖文加分值（最大）', maxServerPercent: '同一服务器帖文的最大占比（%，100为不限制）' });
Object.assign(recommendedTimelineAdminTexts['zh-TW']!, { serverAffinityBonus: '常互動伺服器貼文加分值（最大）', serverDiversityBonus: '候選較少伺服器貼文加分值（最大）', maxServerPercent: '同一伺服器貼文的最大占比（%，100為不限制）' });
const recommendedTimelineAdminText: RecommendedAdminText = { ...recommendedAdminDefaultText, ...(recommendedTimelineAdminTexts[window.document.documentElement.lang] ?? {}) };

function addAbuseReportReason() {
	abuseReportReasons.value.push('');
}

function removeAbuseReportReason(index: number) {
	abuseReportReasons.value.splice(index, 1);
}

function saveAbuseReportReasons() {
	if (normalizedAbuseReportReasons.value.length === 0) {
		os.alert({ type: 'error', text: window.document.documentElement.lang === 'ja-JP' || window.document.documentElement.lang === 'ja-KS' ? '通報理由は1件以上登録してください。' : 'Register at least one report reason.' });
		return;
	}

	abuseReportReasons.value = normalizedAbuseReportReasons.value;
	os.apiWithDialog('admin/update-meta', {
		abuseReportReasons: abuseReportReasons.value,
	} as never).then(() => fetchInstance(true));
}

async function onChange_enableRegistration(value: boolean) {
	if (value) {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts.acknowledgeNotesAndEnable,
		});
		if (canceled) return;
	}

	enableRegistration.value = value;

	os.apiWithDialog('admin/update-meta', {
		disableRegistration: !value,
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_hashtagSearchPartialMatch(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		hashtagSearchPartialMatch: value,
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_emailRequiredForSignup(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		emailRequiredForSignup: value,
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_enableRecommendedTimeline(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		enableRecommendedTimeline: value,
	} as never).then(() => {
		fetchInstance(true);
	});
}

function onChange_collectRecommendedTimelineNotes(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		collectRecommendedTimelineNotes: value,
	} as never).then(() => {
		fetchInstance(true);
	});
}

async function addRecommendedTimelineAllowedUser() {
	const user = await os.selectUser({ includeSelf: true });
	if (!recommendedTimelineAllowedUserIds.value.includes(user.id)) {
		recommendedTimelineAllowedUserIds.value.push(user.id);
	}
}

function removeRecommendedTimelineAllowedUser(userId: string) {
	recommendedTimelineAllowedUserIds.value = recommendedTimelineAllowedUserIds.value.filter(id => id !== userId);
}

function saveRecommendedTimelineAllowedUsers() {
	os.apiWithDialog('admin/update-meta', {
		recommendedTimelineAllowedUserIds: recommendedTimelineAllowedUserIds.value,
	} as never).then(() => fetchInstance(true));
}

function save_recommendedTimelineForcedWords() {
	os.apiWithDialog('admin/update-meta', {
		recommendedTimelineForcedWords: recommendedTimelineForcedWords.value.split('\n').map(word => word.trim()).filter(Boolean),
	} as never).then(() => fetchInstance(true));
}

function save_recommendedSettings() {
	const percentages = recommendedSettings.value.reactionAffinityPercent + recommendedSettings.value.followingPercent + recommendedSettings.value.unknownPercent;
	if (percentages !== 100) {
		os.alert({ type: 'error', text: 'よくリアクションする人・フォロー中・関係のないアカウントの割合は、合計100%にしてください。' });
		return;
	}
	const displayPercentages = recommendedSettings.value.qualityPercent + recommendedSettings.value.balancedPercent + recommendedSettings.value.freshPercent;
	if (displayPercentages !== 100) {
		os.alert({ type: 'error', text: '高スコア・バランス・新しめの投稿の割合は、合計100%にしてください。' });
		return;
	}
	os.apiWithDialog('admin/update-meta', {
			recommendedTimelineSettings: {
				...recommendedSettings.value,
				forcedAccounts: recommendedForcedAccounts.value.split('\n').map(value => value.trim()).filter(Boolean),
				boostWords: recommendedBoostWords.value.split('\n').map(value => value.trim()).filter(Boolean),
				negativeWords: recommendedNegativeWords.value.split('\n').map(value => value.trim()).filter(Boolean),
			negativeAccounts: recommendedNegativeAccounts.value.split('\n').map(value => value.trim()).filter(Boolean),
		},
	} as never).then(() => fetchInstance(true));
}

function onChange_ugcVisibilityForVisitor(value: typeof ugcVisibilityForVisitor.value) {
	os.apiWithDialog('admin/update-meta', {
		ugcVisibilityForVisitor: value,
	}).then(() => {
		fetchInstance(true);
	});
}

function save_preservedUsernames() {
	os.apiWithDialog('admin/update-meta', {
		preservedUsernames: preservedUsernames.value.split('\n'),
	}).then(() => {
		fetchInstance(true);
	});
}

function onChange_channelCallEnabled(value: boolean) {
	os.apiWithDialog('admin/update-meta', {
		channelCallEnabled: value,
	});
}

async function endAllChannelCalls() {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.ts._channel.adminEndAllCallsConfirm,
	});
	if (canceled) return;
	await os.apiWithDialog('admin/end-all-channel-calls', {});
}

function save_channelCallChannels() {
	const toIds = (text: string) => text.split('\n').map(s => s.trim()).filter(Boolean);
	os.apiWithDialog('admin/update-meta', {
		channelCallAllowedChannelIds: toIds(channelCallAllowedChannelIds.value),
		channelCallDeniedChannelIds: toIds(channelCallDeniedChannelIds.value),
	});
}

function save_sensitiveWords() {
	os.apiWithDialog('admin/update-meta', {
		sensitiveWords: sensitiveWords.value.split('\n'),
	}).then(() => {
		fetchInstance(true);
	});
}

function save_prohibitedWords() {
	os.apiWithDialog('admin/update-meta', {
		prohibitedWords: prohibitedWords.value.split('\n'),
	}).then(() => {
		fetchInstance(true);
	});
}

function save_prohibitedWordsForNameOfUser() {
	os.apiWithDialog('admin/update-meta', {
		prohibitedWordsForNameOfUser: prohibitedWordsForNameOfUser.value.split('\n'),
	}).then(() => {
		fetchInstance(true);
	});
}

function save_hiddenTags() {
	os.apiWithDialog('admin/update-meta', {
		hiddenTags: hiddenTags.value.split('\n'),
	}).then(() => {
		fetchInstance(true);
	});
}

function save_blockedHosts() {
	os.apiWithDialog('admin/update-meta', {
		blockedHosts: blockedHosts.value.split('\n') || [],
	}).then(() => {
		fetchInstance(true);
	});
}

function save_silencedHosts() {
	os.apiWithDialog('admin/update-meta', {
		silencedHosts: silencedHosts.value.split('\n') || [],
	}).then(() => {
		fetchInstance(true);
	});
}

function save_mediaSilencedHosts() {
	os.apiWithDialog('admin/update-meta', {
		mediaSilencedHosts: mediaSilencedHosts.value.split('\n') || [],
	}).then(() => {
		fetchInstance(true);
	});
}

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts.moderation,
	icon: 'ti ti-shield',
}));
</script>
