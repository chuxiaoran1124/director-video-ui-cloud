<template>
  <div class="batch-plan-page">
    <section class="page-hero">
      <div>
        <div class="eyebrow">内容生成 / 批量数字人生成</div>
        <h1>生成计划管理</h1>
        <p>先创建计划，再进入详情逐个配置数字人执行项。</p>
      </div>
      <div class="hero-actions">
        <el-button type="primary" @click="openCreateDialog()">
          <el-icon><Plus /></el-icon>
          新建批量计划
        </el-button>
      </div>
    </section>

    <section class="filter-card">
      <div class="filter-fields">
        <el-input
          v-model="searchKeyword"
          class="search-input"
          clearable
          placeholder="搜索计划名称"
          @keyup.enter="handlePlanFilterChange"
          @clear="handlePlanFilterChange"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" @click="handlePlanFilterChange">搜索</el-button>
        <el-select
          v-if="canFilterTaskCreator"
          v-model="selectedCreatorUserId"
          class="creator-filter"
          clearable
          filterable
          placeholder="全部成员"
          :loading="creatorOptionsLoading"
          @change="handlePlanFilterChange"
        >
          <el-option
            v-for="member in creatorOptions"
            :key="member.userId"
            :label="member.name ? `${member.name}（${member.username}）` : member.username"
            :value="member.userId"
          />
        </el-select>
      </div>
      <el-button :loading="listLoading" @click="loadPlanList()">
        <el-icon><Refresh /></el-icon>
        刷新
      </el-button>
    </section>

    <section class="table-card">
      <el-table
        v-loading="listLoading"
        :data="planList"
        row-key="id"
        fit
        style="width: 100%"
        :header-cell-style="tableHeaderStyle"
      >
        <el-table-column label="计划名称" min-width="135" show-overflow-tooltip>
          <template #default="{ row }">
            <button class="plan-name" type="button" @click="openDetail(row)">{{ row.name || `计划 #${row.id}` }}</button>
            <div class="plan-id">ID: {{ row.id }}</div>
          </template>
        </el-table-column>
        <el-table-column label="脚本" min-width="145" show-overflow-tooltip>
          <template #default="{ row }"><span class="script-cell">{{ isAudioPlan(row) ? '音频驱动' : truncate(row.script?.content || '', 62) }}</span></template>
        </el-table-column>
        <el-table-column label="执行方式" min-width="85" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.scheduleMode === 'overnight' ? 'warning' : 'info'">{{ scheduleModeLabel(row.scheduleMode) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="72" align="center">
          <template #default="{ row }"><el-tag size="small" :type="statusType(row.statusKey)">{{ statusLabel(row.statusKey) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="任务进度" min-width="88" align="center">
          <template #default="{ row }">
            <div class="progress-cell">
              <span>{{ row.completedCount }}/{{ row.totalCount }}</span>
              <el-progress :percentage="row.totalCount ? Math.round(row.completedCount / row.totalCount * 100) : 0" :show-text="false" :stroke-width="7" />
            </div>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="115" align="center"><template #default="{ row }"><span class="time-cell">{{ formatTime(row.createTime) }}</span></template></el-table-column>
        <el-table-column label="任务开始时间" min-width="115" align="center"><template #default="{ row }"><span class="time-cell">{{ formatTime(row.startTime) }}</span></template></el-table-column>
        <el-table-column label="完成时间" min-width="115" align="center"><template #default="{ row }"><span class="time-cell">{{ formatTime(row.endTime) }}</span></template></el-table-column>
        <el-table-column label="操作" min-width="190" align="center">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="openDetail(row)">{{ row.statusKey === 'draft' ? '继续配置' : '任务详情' }}</el-button>
              <el-button v-if="row.statusKey === 'draft'" link type="danger" @click="deletePlan(row)">删除</el-button>
              <el-button v-if="canCancelPlan(row)" link type="warning" @click="cancelPlan(row)">取消</el-button>
            </div>
          </template>
        </el-table-column>
        <template #empty><el-empty description="暂无批量数字人生成计划" /></template>
      </el-table>
      <div class="pagination-bar">
        <span>共 {{ planTotal }} 个计划</span>
        <el-pagination
          v-model:current-page="planPage"
          v-model:page-size="planPageSize"
          background
          layout="total, sizes, prev, pager, next"
          :page-sizes="[10, 20, 50]"
          :total="planTotal"
          @current-change="loadPlanList()"
          @size-change="handlePageSizeChange"
        />
      </div>
    </section>

    <el-dialog v-model="createDialog.visible" title="新建批量数字人生成计划" width="72%" append-to-body destroy-on-close>
      <el-form ref="createFormRef" :model="planForm" :rules="createRules" label-position="top" class="create-form">
        <div class="form-grid form-grid-two">
          <el-form-item label="计划名称" prop="planName">
            <el-input v-model="planForm.planName" maxlength="80" show-word-limit placeholder="例如：8月新品批量数字人生成" />
          </el-form-item>
          <el-form-item label="执行方式" prop="scheduleMode">
            <el-radio-group v-model="planForm.scheduleMode">
              <el-radio-button label="immediate">立即执行</el-radio-button>
              <el-radio-button label="scheduled">指定时间</el-radio-button>
              <el-radio-button label="overnight">夜间预排</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </div>

        <el-form-item v-if="planForm.scheduleMode === 'scheduled'" label="计划执行时间" prop="scheduledAt">
          <el-date-picker v-model="planForm.scheduledAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" format="YYYY-MM-DD HH:mm:ss" class="w-full" :disabled-date="disablePastDate" />
        </el-form-item>

        <section v-if="!draftIsAudio" class="create-section">
          <div class="section-heading-row">
            <div><strong>脚本内容 <span class="required">*</span></strong></div>
            <div class="script-actions">
              <el-button plain @click="openScriptSelector('library')">脚本库</el-button>
              <el-button plain @click="openScriptSelector('history')">历史记录</el-button>
            </div>
          </div>
          <el-form-item prop="scriptContent" class="script-form-item">
            <el-input v-model="planForm.scriptContent" type="textarea" :rows="8" maxlength="2000" show-word-limit placeholder="请直接输入本次所有视频共用的脚本内容" @input="markScriptManual" />
          </el-form-item>
          <div v-if="planForm.scriptSource !== 'manual'" class="selected-script-source">
            已从{{ planForm.scriptSource === 'library' ? '脚本库' : '历史记录' }}选入，可继续在上方修改；修改后按手工脚本保存。
          </div>
        </section>

        <section v-if="!draftIsAudio" class="create-section">
          <div class="section-heading-row">
            <div><strong>需要的增强能力</strong><p>只选择本计划需要的能力；具体样式在第一个执行项中配置。</p></div>
          </div>
          <el-checkbox-group v-model="planForm.processTypes" class="feature-checkboxes">
            <el-checkbox label="subtitle" border>字幕</el-checkbox>
            <el-checkbox label="corner_mark" border>角标</el-checkbox>
            <el-checkbox label="banner_overlay" border>横幅</el-checkbox>
          </el-checkbox-group>
        </section>
        <p v-if="draftIsAudio">创建空音频草稿后，在执行项配置区选择多个形象和一条共用完整音频，无需填写文案或选择声音。</p>
      </el-form>
      <template #footer>
        <el-button @click="createDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="createDialog.submitting" @click="createDraftPlan">创建任务并配置数字人</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detail.visible" class="batch-detail-drawer" title="批量数字人生成详情" size="96%" destroy-on-close @closed="closeDetail">
      <div v-if="detail.plan" class="detail-page">
        <div class="detail-title-row">
          <div>
            <div class="eyebrow">批量计划 #{{ detail.plan.id }}</div>
            <h2>{{ detail.plan.name }}</h2>
            <p>{{ scheduleModeLabel(detail.plan.scheduleMode) }} · {{ statusLabel(detail.plan.statusKey) }}</p>
          </div>
        </div>

        <div class="plan-summary">
          <div class="summary-card script-summary">
            <span class="summary-title">{{ detailIsAudio ? '音频驱动' : '脚本' }}</span>
            <p v-if="detailIsAudio">使用完整音频，不需要配音声音或文案。执行项按快照展示，源音频删除后任务历史仍保留。</p>
            <el-input v-else-if="detail.plan.statusKey === 'draft'" v-model="planForm.scriptContent" type="textarea" :rows="2" maxlength="2000" placeholder="输入本计划共用脚本" @input="markScriptManual" />
            <p v-else>{{ detail.plan.script?.content }}</p>
          </div>
          <div class="summary-card plan-settings-summary">
            <div class="summary-setting-block">
              <span class="summary-title">增强能力</span>
              <el-checkbox-group v-if="detail.plan.statusKey === 'draft' && !detailIsAudio" v-model="planForm.processTypes" class="summary-feature-checkboxes">
                <el-checkbox label="subtitle" border>字幕</el-checkbox>
                <el-checkbox label="corner_mark" border>角标</el-checkbox>
                <el-checkbox label="banner_overlay" border>横幅</el-checkbox>
              </el-checkbox-group>
              <div v-else-if="detail.plan.statusKey === 'draft' && draftIsAudio" class="summary-tags"><em>无</em></div>
              <div v-else class="summary-tags"><el-tag v-for="type in detail.plan.processTypes" :key="type" size="small" effect="plain">{{ processTypeLabel(type) }}</el-tag><em v-if="!detail.plan.processTypes.length">无</em></div>
            </div>
            <div class="summary-setting-block">
              <span class="summary-title">执行方式</span>
              <template v-if="detail.plan.statusKey === 'draft'">
                <el-radio-group v-model="planForm.scheduleMode" class="summary-schedule-mode">
                  <el-radio-button label="immediate">立即执行</el-radio-button>
                  <el-radio-button label="scheduled">指定时间</el-radio-button>
                  <el-radio-button label="overnight">夜间预排</el-radio-button>
                </el-radio-group>
                <el-date-picker
                  v-if="planForm.scheduleMode === 'scheduled'"
                  v-model="planForm.scheduledAt"
                  type="datetime"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  format="YYYY-MM-DD HH:mm:ss"
                  placeholder="选择计划执行时间"
                  :disabled-date="disablePastDate"
                />
              </template>
              <p v-else>{{ scheduleModeLabel(detail.plan.scheduleMode) }}<template v-if="detail.plan.scheduleMode === 'scheduled'"> · {{ formatTime(detail.plan.scheduledAt) }}</template></p>
            </div>
          </div>
          <div class="summary-card time-summary">
            <span class="summary-title">任务时间</span>
            <div class="time-summary-grid">
              <div><small>创建时间</small><strong>{{ formatTime(detail.plan.createTime) }}</strong></div>
              <div><small>计划执行</small><strong>{{ detail.plan.scheduleMode === 'scheduled' ? formatTime(detail.plan.scheduledAt) : scheduleModeLabel(detail.plan.scheduleMode) }}</strong></div>
              <div><small>任务开始</small><strong>{{ formatTime(detail.plan.startTime) }}</strong></div>
              <div><small>任务完成</small><strong>{{ formatTime(detail.plan.endTime) }}</strong></div>
            </div>
          </div>
        </div>

        <template v-if="detail.plan.statusKey === 'draft'">
          <div class="draft-workspace">
            <aside class="performer-sidebar">
              <div class="sidebar-heading">
                <div><strong>数字人执行项</strong><span>{{ planForm.performerConfigs.length }}/50</span></div>
                <div class="sidebar-actions">
                  <el-button size="small" type="primary" plain :disabled="planForm.performerConfigs.length >= 50" @click="addPerformer"><el-icon><Plus /></el-icon>添加</el-button>
                  <el-button size="small" plain :disabled="!planForm.performerConfigs.length" @click="clearAllPerformers">清空</el-button>
                </div>
              </div>
              <button
                v-for="(config, index) in planForm.performerConfigs"
                :key="config.key"
                class="performer-nav-item"
                :class="{ active: activePerformerIndex === index }"
                type="button"
                @click="activePerformerIndex = index"
              >
                <img v-if="performerCover(config)" :src="performerCover(config)" alt="" />
                <span v-else class="nav-placeholder"><el-icon><Picture /></el-icon></span>
                <span class="nav-main"><strong>执行项 {{ index + 1 }}</strong><small>{{ performerSummary(config) }}</small></span>
                <el-icon v-if="performerReady(config)" class="ready-icon"><CircleCheck /></el-icon>
              </button>
              <el-button v-if="planForm.performerConfigs.length > 1" class="remove-active" link type="danger" @click="removePerformer(activePerformerIndex)">移除当前执行项</el-button>
            </aside>

            <main v-if="activePerformer" class="performer-editor">
              <div class="editor-heading">
                <div><span class="step-badge">{{ activePerformerIndex + 1 }}</span><div><h3>配置执行项 {{ activePerformerIndex + 1 }}</h3><p>{{ draftIsAudio ? '多个形象共用一条完整音频，无需声音或脚本文案。' : '脚本已经自动带入，只需要选择人和声音并完成必要细调。' }}</p></div></div>
                <el-switch v-if="activePerformerIndex > 0 && !draftIsAudio" v-model="activePerformer.inheritFromFirst" active-text="沿用第1项设置" @change="handleInheritanceChange" />
              </div>

              <div class="editor-layout">
                <section class="editor-form-panel">
                  <el-collapse v-model="activeConfigSections" class="config-collapse">
                    <el-collapse-item name="identity">
                      <template #title>
                        <div class="collapse-title"><strong>{{ draftIsAudio ? '数字人与共用音频' : '数字人与声音' }} <span class="required">*</span></strong><span>{{ draftIsAudio ? '完整音频，不裁剪' : '与单条数字人生成一致' }}</span></div>
                      </template>
                    <el-radio-group :model-value="activePerformer.selectionMode" class="performer-selection-modes" @update:model-value="handleSelectionModeChange">
                      <el-radio-button label="binding">选择绑定关系</el-radio-button>
                      <el-radio-button label="custom">单独选择形象和声音</el-radio-button>
                      <el-radio-button label="first_voice">多选叉乘</el-radio-button>
                      <el-radio-button label="audio">多选叉乘-音频驱动</el-radio-button>
                    </el-radio-group>
                    <div v-if="draftIsAudio" class="picker-row">
                      <el-input :model-value="audioHumanLabel" readonly placeholder="点击多选数字人，最多50个" @click="openAssetPicker('human')">
                        <template #prepend>选择形象</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('human')" /></template>
                      </el-input>
                      <el-input :model-value="sharedAudio[0]?.name || ''" readonly placeholder="上传入库 / 历史音频（单条共用）" @click="audioPickerVisible = true">
                        <template #prepend>共用音频</template><template #append><el-button :icon="Search" @click.stop="audioPickerVisible = true" /></template>
                      </el-input>
                    </div>
                    <div v-else-if="activePerformer.selectionMode === 'binding'" class="picker-row single-picker">
                      <el-input :model-value="selectedBinding(activePerformer)?.name || ''" readonly placeholder="点击选择绑定关系" @click="openAssetPicker('binding')">
                        <template #prepend>绑定关系</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('binding')" /></template>
                      </el-input>
                    </div>
                    <div v-else-if="activePerformer.selectionMode === 'first_voice'" class="picker-row">
                      <el-input :model-value="activePerformerIndex === 0 ? firstVoiceHumanLabel() : selectedHuman(activePerformer)?.name || ''" readonly :placeholder="activePerformerIndex === 0 ? '可多选数字人，确认后覆盖执行项队列' : '点击选择数字人'" @click="openAssetPicker('human')">
                        <template #prepend>选择形象</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('human')" /></template>
                      </el-input>
                      <template v-if="activePerformerIndex === 0">
                        <el-input :model-value="selectedVoice(activePerformer)?.name || ''" readonly placeholder="点击选择第1项声音" @click="openAssetPicker('voice')">
                          <template #prepend>第1项声音</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('voice')" /></template>
                        </el-input>
                      </template>
                      <el-input v-else :model-value="firstPerformerVoice()?.name || ''" readonly :placeholder="firstPerformerVoice() ? '' : '请先为第1项选择声音'">
                        <template #prepend>跟随声音</template>
                      </el-input>
                    </div>
                    <div v-else class="picker-row">
                      <el-input :model-value="selectedHuman(activePerformer)?.name || ''" readonly placeholder="点击选择数字人" @click="openAssetPicker('human')">
                        <template #prepend>选择形象</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('human')" /></template>
                      </el-input>
                      <el-input :model-value="selectedVoice(activePerformer)?.name || ''" readonly placeholder="点击选择声音" @click="openAssetPicker('voice')">
                        <template #prepend>选择配音</template><template #append><el-button :icon="Search" @click.stop="openAssetPicker('voice')" /></template>
                      </el-input>
                    </div>
                    <div v-if="performerReady(activePerformer)" class="selection-preview-strip">
                      <img v-if="performerCover(activePerformer)" :src="performerCover(activePerformer)" alt="数字人封面" />
                      <span>{{ performerSummary(activePerformer) }}</span>
                      <el-button v-if="performerVoiceUrl(activePerformer)" link type="primary" @click="playVoice(performerVoiceUrl(activePerformer), performerSummary(activePerformer))"><el-icon><Headset /></el-icon>试听</el-button>
                    </div>
                    </el-collapse-item>

                    <el-collapse-item v-if="!draftIsAudio && planForm.processTypes.length" name="enhancement">
                      <template #title>
                        <div class="collapse-title"><strong>增强设置</strong><span>{{ activePerformerIndex === 0 ? '第1项必须完成，后续默认沿用' : '可取消沿用后微调' }}</span></div>
                      </template>
                    <div v-if="planForm.processTypes.includes('corner_mark')" class="enhancement-row">
                      <span class="enhancement-label">角标 <em>*</em></span>
                      <div class="enhancement-control">
                        <el-select v-model="activePerformer.postProcessConfig.cornerMarkId" filterable clearable placeholder="选择角标" :disabled="activePerformerIndex > 0 && activePerformer.inheritFromFirst">
                          <el-option v-for="item in cornerMarkOptions" :key="item.id" :label="item.name" :value="item.id" />
                        </el-select>
                        <small v-if="!cornerMarkOptions.length" class="asset-empty-warning">当前团队暂无可用角标，请先在素材管理中创建。</small>
                      </div>
                    </div>
                    <div v-if="planForm.processTypes.includes('banner_overlay')" class="enhancement-row">
                      <span class="enhancement-label">横幅 <em>*</em></span>
                      <div class="enhancement-control">
                        <el-select v-model="activePerformer.postProcessConfig.bannerOverlayId" filterable clearable placeholder="选择横幅" :disabled="activePerformerIndex > 0 && activePerformer.inheritFromFirst">
                          <el-option v-for="item in bannerOverlayOptions" :key="item.id" :label="item.name" :value="item.id" />
                        </el-select>
                        <small v-if="!bannerOverlayOptions.length" class="asset-empty-warning">当前团队暂无可用横幅，请先在素材管理中创建。</small>
                      </div>
                    </div>
                    <div v-if="planForm.processTypes.includes('subtitle')" class="subtitle-note">
                      字幕样式在右侧预览区调整，配置会随当前执行项保存。
                    </div>
                    </el-collapse-item>

                    <el-collapse-item v-if="!draftIsAudio" name="script">
                      <template #title>
                        <div class="collapse-title"><strong>本项脚本</strong><span>由父计划统一填入</span></div>
                      </template>
                      <el-input :model-value="planForm.scriptContent" type="textarea" :rows="3" readonly />
                    </el-collapse-item>
                  </el-collapse>
                </section>

                <aside class="preview-panel">
                  <div class="preview-heading"><strong>预览效果</strong><span>执行项 {{ activePerformerIndex + 1 }}</span></div>
                  <SubtitlePreview
                    v-if="activePreviewProcessTypes.length"
                    :key="activePerformer.key"
                    :frame-base64="activePreviewFrame"
                    :script-text="planForm.scriptContent"
                    :corner-mark-url="activeCornerMarkUrl"
                    :banner-overlay-base64="activeBannerBase64"
                    :process-types="activePreviewProcessTypes"
                    :enable-subtitle="planForm.processTypes.includes('subtitle')"
                    :initial-config="activeEffectivePostProcessConfig.subtitleConfig"
                    @update:config="updateActiveSubtitleConfig"
                  />
                  <div v-else class="cover-preview" :class="{ landscape: activePerformer.videoOptions.videoType === 1 }">
                    <img v-if="performerCover(activePerformer)" :src="performerCover(activePerformer)" alt="数字人预览" />
                    <div v-else><el-icon><Picture /></el-icon><span>选择数字人后显示封面预览</span></div>
                  </div>
                  <p class="preview-help">这里只加载数字人封面；不会提前下载或播放完整视频。</p>
                </aside>
              </div>
            </main>
          </div>
        </template>

        <section v-else class="child-table-card">
          <div class="section-heading-row"><div><strong>视频子任务</strong><p>点击预览时才加载结果视频。</p></div><el-tag>{{ detail.children.length }} 条</el-tag></div>
          <div class="child-filters">
            <el-input v-model="childNameQuery" placeholder="搜索视频名称" clearable @keyup.enter="applyChildFilters" @clear="applyChildFilters" />
            <el-select v-model="childGenderQuery" clearable placeholder="全部性别" @change="applyChildFilters">
              <el-option label="男" value="male" /><el-option label="女" value="female" />
            </el-select>
            <el-button type="primary" @click="applyChildFilters">搜索</el-button>
            <span>筛选结果 {{ filteredChildren.length }} 条</span>
          </div>
          <div class="child-download-actions">
            <span>已勾选 {{ selectedChildren.length }} 条</span>
            <el-button type="primary" :disabled="!selectedChildren.length || zipVisible" @click="downloadPlanVideos('selected')">下载勾选</el-button>
            <el-button type="success" :disabled="!downloadableChildren.length || zipVisible" @click="downloadPlanVideos('all')">下载全部（{{ downloadableChildren.length }}）</el-button>
            <el-button v-if="selectedChildren.length" link @click="selectedChildIds = []">清空勾选</el-button>
          </div>
          <el-table :data="filteredChildren" row-key="id" fit style="width:100%" :header-cell-style="tableHeaderStyle">
            <el-table-column width="48" align="center">
              <template #header>
                <el-checkbox :model-value="allVisibleChildrenSelected" :indeterminate="someVisibleChildrenSelected && !allVisibleChildrenSelected" :disabled="!visibleDownloadableChildren.length" aria-label="勾选当前筛选结果" @change="toggleVisibleChildren" />
              </template>
              <template #default="{ row }">
                <el-checkbox :model-value="selectedChildIds.includes(String(row.id))" :disabled="!row.videoUrl" :aria-label="`勾选视频 ${row.videoName || row.seqNo}`" @change="toggleChildSelection(row)" />
              </template>
            </el-table-column>
            <el-table-column label="#" min-width="55" align="center"><template #default="{ row }">{{ row.seqNo }}</template></el-table-column>
            <el-table-column label="封面" min-width="90" align="center"><template #default="{ row }"><img v-if="row.coverUrl" :src="row.coverUrl" class="child-cover" alt="" /><span v-else>-</span></template></el-table-column>
            <el-table-column label="视频名称" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ row.videoName || `${detail.plan?.name || '视频'}-${row.seqNo}` }}</template></el-table-column>
            <el-table-column :label="detailIsAudio ? '数字人 / 音频' : '数字人 / 声音'" min-width="210"><template #default="{ row }"><strong>{{ row.digitalHumanName || row.performerName || '-' }}</strong><p>{{ row.audioName || row.voiceName || '-' }}</p><AudioSnapshotPlayer v-if="row.selectionMode === 'audio'" :url="row.audioUrl" :active="detail.visible" /></template></el-table-column>
            <el-table-column label="性别" min-width="70" align="center"><template #default="{ row }">{{ row.digitalHumanGender === 'male' ? '男' : row.digitalHumanGender === 'female' ? '女' : '未分类' }}</template></el-table-column>
            <el-table-column label="状态" min-width="100" align="center"><template #default="{ row }"><el-tag :type="statusType(row.statusKey)">{{ statusLabel(row.statusKey) }}</el-tag></template></el-table-column>
            <el-table-column label="开始时间" min-width="155" align="center"><template #default="{ row }">{{ formatTime(row.startTime) }}</template></el-table-column>
            <el-table-column label="完成时间" min-width="155" align="center"><template #default="{ row }">{{ formatTime(row.endTime) }}</template></el-table-column>
            <el-table-column label="操作" min-width="190" align="center">
              <template #default="{ row }">
                <el-button v-if="row.videoUrl" link type="primary" @click="openVideoPreview(row)">预览</el-button>
                <el-button v-if="row.videoUrl" link type="success" @click="downloadChild(row)">下载</el-button>
                <el-button v-if="row.retryable" link type="warning"
                  :loading="retryingChildIds.has(String(row.id))" :disabled="retryingChildIds.has(String(row.id))"
                  @click="retryChild(row)">失败重试</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </div>
      <el-skeleton v-else :rows="8" animated />
      <template #footer>
        <div v-if="detail.plan" class="detail-footer-actions">
          <el-button :loading="detail.loading" @click="refreshDetail"><el-icon><Refresh /></el-icon>刷新</el-button>
          <template v-if="detail.plan.statusKey === 'draft'">
            <el-button :loading="detail.saving" :disabled="detail.starting || audioStartUncertainIds.has(String(detail.plan.id))" @click="saveDraftConfiguration(true)">保存草稿</el-button>
            <el-button type="success" :loading="detail.starting" :disabled="detail.saving || audioStartUncertainIds.has(String(detail.plan.id))" @click="saveAndStartPlan">保存并提交执行</el-button>
            <span v-if="audioStartUncertainIds.has(String(detail.plan.id))">提交结果未确认，请刷新详情确认状态，勿重复提交。</span>
            <el-button type="warning" plain @click="cancelPlan(detail.plan)">取消计划</el-button>
          </template>
          <el-button v-else-if="canCancelPlan(detail.plan)" type="warning" plain @click="cancelPlan(detail.plan)">取消计划</el-button>
        </div>
      </template>
    </el-drawer>

    <el-dialog v-model="audioPickerVisible" title="选择共用完整音频" width="76%" append-to-body destroy-on-close>
      <AudioAssetPicker :model-value="sharedAudio" single :active="audioPickerVisible && detail.visible && draftIsAudio" @update:model-value="setSharedAudio" />
      <template #footer><el-button type="primary" @click="audioPickerVisible = false">完成选择</el-button></template>
    </el-dialog>

    <el-dialog v-model="scriptSelector.visible" title="选择脚本" width="76%" append-to-body>
      <el-tabs v-model="scriptSelector.mode" @tab-change="handleScriptTabChange">
        <el-tab-pane label="脚本库" name="library" />
        <el-tab-pane label="历史记录" name="history" />
      </el-tabs>
      <el-input v-model="scriptSelector.search" class="selector-search" clearable placeholder="查找脚本内容或标签">
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <el-table :data="filteredScriptOptions" height="420" border :header-cell-style="tableHeaderStyle">
        <template v-if="scriptSelector.mode === 'library'">
          <el-table-column prop="title" label="标题" min-width="150" />
          <el-table-column label="标签" min-width="160"><template #default="{ row }"><el-tag v-for="tag in row.tags" :key="tag" size="small" effect="plain">{{ tag }}</el-tag></template></el-table-column>
          <el-table-column prop="content" label="内容" min-width="360" show-overflow-tooltip />
        </template>
        <template v-else>
          <el-table-column prop="createTime" label="生成时间" min-width="170"><template #default="{ row }">{{ formatTime(row.createTime) }}</template></el-table-column>
          <el-table-column prop="content" label="内容片段" min-width="500" show-overflow-tooltip />
        </template>
        <el-table-column label="操作" width="100" align="center" fixed="right"><template #default="{ row }"><el-button type="primary" @click="selectScript(row)">选入</el-button></template></el-table-column>
      </el-table>
    </el-dialog>

    <el-dialog v-model="assetPicker.visible" :title="assetPickerTitle" width="82%" append-to-body @closed="resetAssetPickerState">
      <div class="asset-picker-toolbar">
        <div class="asset-picker-filters">
          <el-input v-model="assetPicker.search" class="selector-search" clearable :placeholder="`搜索${assetPickerTitle}`"><template #prefix><el-icon><Search /></el-icon></template></el-input>
          <el-select v-if="assetPicker.type === 'human'" v-model="assetPicker.gender" clearable placeholder="全部性别" class="asset-gender-filter">
            <el-option label="男" value="male" /><el-option label="女" value="female" />
          </el-select>
        </div>
        <div v-if="assetPicker.type === 'human'" class="asset-display-size-control">
          <span>卡片展示大小</span>
          <el-slider
            data-testid="human-picker-scale-slider"
            v-model="humanPickerScale"
            :min="0.75"
            :max="1.5"
            :step="0.05"
            :disabled="humanPickerScaleLocked || humanPickerPreferenceSaving"
            :show-tooltip="false"
            @change="saveHumanPickerPreference"
          />
          <span data-testid="human-picker-scale-value" class="asset-display-size-value">{{ Math.round(humanPickerScale * 100) }}%</span>
          <el-button data-testid="human-picker-scale-lock" size="small" plain :disabled="humanPickerPreferenceSaving" :type="humanPickerScaleLocked ? 'success' : 'primary'" @click="toggleHumanPickerScaleLock">
            <el-icon><Lock v-if="humanPickerScaleLocked" /><Unlock v-else /></el-icon>
            {{ humanPickerScaleLocked ? '已锁定' : '锁定' }}
          </el-button>
        </div>
      </div>
      <div v-if="assetPicker.type === 'human'" class="asset-display-size-hint">缩小时卡片会自动变小并重新排版，间距保持不变，后面的数字人会顺滑顶上来；当前每行 {{ humanPickerColumns }} 个。</div>
      <TransitionGroup v-if="assetPicker.type !== 'voice' && filteredAssetOptions.length" name="asset-card-reflow" tag="div" class="asset-grid" :class="{ 'asset-grid-human': assetPicker.type === 'human' }" :style="assetPicker.type === 'human' ? humanPickerGridStyle : undefined">
        <button v-for="item in filteredAssetOptions" :key="item.id" class="asset-card" :class="{ 'asset-card-selected': assetPicker.multi && selectedHumanIds.includes(String(item.id)) }" type="button" @click="selectAsset(item)">
          <div class="asset-card-visual">
            <img v-if="assetImageUsable(item)" :src="assetCover(item)" alt="" @error="handleAssetImageError(item)" />
            <span v-else class="asset-card-placeholder"><el-icon><Picture /></el-icon></span>
          </div>
          <span v-if="assetPicker.multi" class="asset-selection-check" :class="{ checked: selectedHumanIds.includes(String(item.id)) }"><el-icon v-if="selectedHumanIds.includes(String(item.id))"><CircleCheck /></el-icon></span>
          <strong>{{ assetTitle(item) }}</strong>
          <small>{{ assetSubtitle(item) }}</small>
          <el-button type="primary" size="small" @click.stop="selectAsset(item)">{{ assetPicker.multi && selectedHumanIds.includes(String(item.id)) ? '已选' : '选入' }}</el-button>
        </button>
      </TransitionGroup>
      <el-empty v-else-if="assetPicker.type !== 'voice'" :description="assetPickerEmptyText" :image-size="72" />
      <el-table v-else :data="filteredAssetOptions" height="440" border :header-cell-style="tableHeaderStyle">
        <el-table-column prop="name" label="声音名称" min-width="220" />
        <el-table-column prop="language" label="语言" min-width="120" />
        <el-table-column label="试听" min-width="120" align="center"><template #default="{ row }"><el-button v-if="row.url" link type="primary" @click="playVoice(row.url, row.name)"><el-icon><Headset /></el-icon>试听</el-button></template></el-table-column>
        <el-table-column label="操作" width="100" align="center"><template #default="{ row }"><el-button type="primary" @click="selectAsset(row)">选入</el-button></template></el-table-column>
      </el-table>
      <template v-if="assetPicker.multi" #footer>
        <div class="asset-picker-footer"><span>已选 {{ selectedHumanIds.length }} 个形象；{{ audioHumanPicker ? '所有形象共用所选的一条音频，最多50个。' : '确认后会覆盖当前执行项队列，后续声音跟随第1项。' }}</span><div><el-button @click="assetPicker.visible = false">取消</el-button><el-button type="primary" @click="confirmMultiHumanSelection">确认选择</el-button></div></div>
      </template>
    </el-dialog>

    <el-dialog v-model="preview.visible" :title="preview.title" width="72%" append-to-body @closed="stopPreview">
      <div class="video-preview-wrap"><el-skeleton v-if="preview.loading" :rows="5" animated /><video v-else-if="preview.url" ref="previewVideo" :src="preview.url" controls autoplay playsinline @error="handleVideoPreviewError" /></div>
      <template #footer></template>
    </el-dialog>
    <VideoZipProgress v-bind="zipProgress" :visible="zipVisible" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, Headset, Lock, Picture, Plus, Refresh, Search, Unlock } from '@element-plus/icons-vue'
import { consumeVersionRefreshState, registerVersionRefreshBlocker, registerVersionRefreshState } from '/@/utils/versionRefresh'
import SubtitlePreview from '/@/components/SubtitlePreview/index.vue'
import VideoZipProgress from '/@/components/VideoZipProgress.vue'
import AudioAssetPicker from '/@/components/AudioAssets/AudioAssetPicker.vue'
import { audioDraftPayload, restoreSharedAudio } from '/@/components/AudioAssets/audioDraft'
import type { AudioAsset } from '/@/api/material/audioAssets'
import AudioSnapshotPlayer from '/@/components/AudioAssets/AudioSnapshotPlayer.vue'
import { directVideoUrl, downloadVideoDirect, type ZipProgress } from '/@/utils/download'
import { downloadVideoZip } from '/@/utils/downloadInteraction'
import { VideoRetryError } from '/@/utils/videoRetry'
import { getUserList, type IUserListItem } from '/@/api/user'
import { useLayoutStore } from '/@/store/modules/layout'
import {
  cancelVideoBatchPlan,
  createVideoBatchPlan,
  deleteVideoBatchPlan,
  downloadFileByProxy,
  getBannerOverlayList,
  getBindingList,
  getCornerMarkList,
  getDigitalHumanList,
  getDigitalHumanPickerPreference,
  getScriptHistoryList,
  getScriptPaginateList,
  getVideoBatchPlanDetail,
  getVideoBatchPlanList,
  getVoiceList,
  retryVideoBatchChild,
  startVideoBatchPlan,
  updateDigitalHumanPickerPreference,
  updateVideoBatchPlan
} from '/@/api/material'

type ScheduleMode = 'immediate' | 'scheduled' | 'overnight'
type ScriptSource = 'manual' | 'library' | 'history'
type StatusKey = 'draft' | 'waiting' | 'running' | 'completed' | 'partial_failed' | 'failed' | 'cancelled'
type AssetPickerType = 'binding' | 'human' | 'voice'

interface ScriptOption { id: string | number; title: string; content: string; tags: string[]; createTime?: string }
interface AssetOption { id: string | number; name: string; coverUrl?: string; url?: string; videoUrl?: string; language?: string; gender?: string; tags?: string[] }
type PerformerSelectionMode = 'binding' | 'custom' | 'first_voice' | 'audio'
interface BindingOption { id: string | number; name: string; digitalHumanId?: string | number | null; voiceId?: string | number | null; digitalHumanName: string; voiceName: string; coverUrl?: string; voiceUrl?: string }
interface PerformerConfig {
  key: string
  selectionMode: PerformerSelectionMode
  bindingId: string | number | null
  digitalHumanId: string | number | null
  voiceId: string | number | null
  audioAssetId: string | number | null
  audioName: string
  audioUrl: string
  inheritFromFirst: boolean
  videoOptions: { language: string; videoType: 0 | 1 }
  postProcessConfig: { processTypes: string[]; subtitleSelector: number; subtitleConfig: Record<string, any>; cornerMarkId: string | number | null; bannerOverlayId: string | number | null }
}
interface BatchChild {
  id: string | number; seqNo: number; bindingId?: string | number; selectionMode?: PerformerSelectionMode | 'audio'; digitalHumanId?: string | number | null; voiceId?: string | number | null
  audioAssetId?: string | number; audioName?: string; audioUrl?: string
  bindingName: string; performerName?: string; digitalHumanName: string; digitalHumanGender: string; videoName: string; voiceName: string; statusKey: StatusKey; createTime?: string; startTime?: string; endTime?: string
  errorMessage?: string; videoUrl?: string; coverUrl?: string; videoTaskId?: string | number; retryable?: boolean; postProcessConfig?: Record<string, any>; videoOptions?: Record<string, any>
}
interface BatchPlan {
  id: string | number; name: string; statusKey: StatusKey; scheduleMode: ScheduleMode; scheduledAt?: string; createTime?: string; startTime?: string; endTime?: string
  totalCount: number; completedCount: number; failedCount: number; script?: { source: ScriptSource | 'audio'; sourceId?: string | number | null; title?: string; content?: string }
  processTypes: string[]; cornerMarkId?: string | number | null; bannerOverlayId?: string | number | null; videoOptions?: Record<string, any>; children: BatchChild[]
}

const DEFAULT_SUBTITLE_CONFIG = {
  font_name: '竹言体', font_size: 18, margin_v: 74, primary_colour: '#fee002', outline_colour: '#000000', outline: 1,
  bold: 1, bg_mode: 'none', bg_height: 60, blur_strength: 15, bg_colour: 'rgba(0,0,0,0.5)', blur_subtitles: false
}
const DEFAULT_HUMAN_PICKER_SCALE = 1
const tableHeaderStyle = { background: '#f7f9fc', color: '#536174', fontWeight: '600' }
const layoutStore = useLayoutStore()
const listLoading = ref(false)
const planList = ref<BatchPlan[]>([])
const planPage = ref(1)
const planPageSize = ref(20)
const planTotal = ref(0)
const searchKeyword = ref('')
const appliedPlanKeyword = ref('')
const selectedCreatorUserId = ref<number | null>(null)
const childNameQuery = ref('')
const childGenderQuery = ref('')
const appliedChildName = ref('')
const appliedChildGender = ref('')
const creatorOptions = ref<IUserListItem[]>([])
const creatorOptionsLoading = ref(false)
const activeConfigSections = ref<string[]>(['identity', 'enhancement', 'script'])
const createFormRef = ref<any>()
const activePerformerIndex = ref(0)
const activePreviewFrame = ref('')
const activeBannerBase64 = ref('')
const previewVideo = ref<HTMLVideoElement | null>(null)
let voiceAudio: HTMLAudioElement | null = null
let previewLoadSequence = 0
let listRefreshTimer: number | null = null
let listRequestSequence = 0
let activeListRequest = 0

const canFilterTaskCreator = computed(() => Boolean(
  layoutStore.getUserInfo.isPlatformSuperAdmin
  || layoutStore.getUserInfo.permissionFlags?.canManageUsers
))

const planForm = reactive({
  id: null as string | number | null,
  planName: '', scriptSource: 'manual' as ScriptSource | 'audio', scriptId: null as string | number | null, historyId: null as string | number | null, scriptContent: '',
  performerConfigs: [] as PerformerConfig[], scheduleMode: 'immediate' as ScheduleMode, scheduledAt: '', processTypes: [] as string[]
})
const createDialog = reactive({ visible: false, submitting: false })
const audioPickerVisible = ref(false)
const sharedAudio = ref<AudioAsset[]>([])
const draftIsAudio = computed(() => planForm.scriptSource === 'audio')
const audioHumanLabel = computed(() => { const count = planForm.performerConfigs.filter(config => config.digitalHumanId != null).length; return count ? `已选择 ${count} 个数字人` : '' })
const audioHumanPicker = ref(false)
const detail = reactive({ visible: false, loading: false, saving: false, starting: false, plan: null as BatchPlan | null, children: [] as BatchChild[] })
const retryingChildIds = reactive(new Set<string>())
let retryDetailRefresh = Promise.resolve()
function isAudioPlan(plan: BatchPlan) { return plan.script?.source === 'audio' || plan.children.some(child => child.selectionMode === 'audio') }
const detailIsAudio = computed(() => detail.plan?.statusKey === 'draft' ? draftIsAudio.value : Boolean(detail.plan && isAudioPlan(detail.plan)))
const audioStartUncertainIds = reactive(new Set<string>())
const filteredChildren = computed(() => detail.children.filter(child => {
  const name = child.videoName || `${detail.plan?.name || '视频'}-${child.seqNo}`
  return (!appliedChildName.value || name.toLowerCase().includes(appliedChildName.value))
    && (!appliedChildGender.value || child.digitalHumanGender === appliedChildGender.value)
}))
const selectedChildIds = ref<string[]>([])
const downloadableChildren = computed(() => detail.children.filter(child => child.videoUrl))
const visibleDownloadableChildren = computed(() => filteredChildren.value.filter(child => child.videoUrl))
const selectedChildren = computed(() => downloadableChildren.value.filter(child => selectedChildIds.value.includes(String(child.id))))
const allVisibleChildrenSelected = computed(() => visibleDownloadableChildren.value.length > 0 && visibleDownloadableChildren.value.every(child => selectedChildIds.value.includes(String(child.id))))
const someVisibleChildrenSelected = computed(() => visibleDownloadableChildren.value.some(child => selectedChildIds.value.includes(String(child.id))))
function toggleChildSelection(child: BatchChild) {
  const id = String(child.id)
  selectedChildIds.value = selectedChildIds.value.includes(id)
    ? selectedChildIds.value.filter(selectedId => selectedId !== id)
    : [...selectedChildIds.value, id]
}
function toggleVisibleChildren(checked: string | number | boolean) {
  const visibleIds = new Set(visibleDownloadableChildren.value.map(child => String(child.id)))
  selectedChildIds.value = checked
    ? [...new Set([...selectedChildIds.value, ...visibleIds])]
    : selectedChildIds.value.filter(id => !visibleIds.has(id))
}
function applyChildFilters() {
  appliedChildName.value = childNameQuery.value.trim().toLowerCase()
  appliedChildGender.value = childGenderQuery.value
}
let restoredPlanList = consumeVersionRefreshState<any>('batch-plan-list')
let restoredPlanTenantId = 0
const restorePlanList = () => {
  if (!restoredPlanList || restoredPlanList.tenantId !== Number(layoutStore.getCurrentTenant?.id || 0)) return false
  planPage.value = Number(restoredPlanList.page) || 1
  planPageSize.value = Number(restoredPlanList.pageSize) || 20
  searchKeyword.value = restoredPlanList.keyword || ''
  appliedPlanKeyword.value = restoredPlanList.appliedKeyword || ''
  selectedCreatorUserId.value = restoredPlanList.creatorId ?? null
  restoredPlanTenantId = Number(layoutStore.getCurrentTenant?.id || 0)
  restoredPlanList = null
  return true
}
restorePlanList()
const unregisterPlanListState = registerVersionRefreshState('batch-plan-list', () => ({
  tenantId: Number(layoutStore.getCurrentTenant?.id || 0), page: planPage.value,
  pageSize: planPageSize.value, keyword: searchKeyword.value,
  appliedKeyword: appliedPlanKeyword.value, creatorId: selectedCreatorUserId.value
}))
const unregisterPlanEditBlocker = registerVersionRefreshBlocker(() => createDialog.visible || detail.visible || audioPickerVisible.value)
const scriptSelector = reactive({ visible: false, mode: 'library' as 'library' | 'history', search: '' })
const assetPicker = reactive({ visible: false, type: 'binding' as AssetPickerType, search: '', gender: '', multi: false })
const selectedHumanIds = ref<string[]>([])
const humanPickerScale = ref(1)
const humanPickerScaleLocked = ref(false)
const humanPickerPreferenceSaving = ref(false)
const preview = reactive({ visible: false, loading: false, url: '', sourceUrl: '', taskId: null as string | number | null, fallbackUsed: false, title: '', downloadingId: null as string | number | null })
const zipVisible = ref(false)
const zipProgress = reactive<ZipProgress>({ phase: 'fetching', completed: 0, total: 0, percent: 0 })
const scriptOptions = ref<ScriptOption[]>([])
const historyOptions = ref<ScriptOption[]>([])
const bindingOptions = ref<BindingOption[]>([])
const digitalHumanOptions = ref<AssetOption[]>([])
const voiceOptions = ref<AssetOption[]>([])
const assetImageFailures = reactive<Record<string, boolean>>({})
const cornerMarkOptions = ref<Array<{ id: string | number; name: string; url?: string }>>([])
const bannerOverlayOptions = ref<Array<{ id: string | number; name: string; url?: string }>>([])
const resourcesLoaded = reactive({ scripts: false, history: false, bindings: false, humans: false, voices: false, corners: false, banners: false })
let tenantResourceGeneration = 0

const createRules = {
  planName: [{ required: true, message: '请输入计划名称', trigger: 'blur' }],
  scriptContent: [{ validator: (_rule: any, value: string, callback: (error?: Error) => void) => draftIsAudio.value || value?.trim() ? callback() : callback(new Error('请输入脚本内容')), trigger: 'blur' }],
  scheduleMode: [{ required: true, message: '请选择执行方式', trigger: 'change' }],
  scheduledAt: [{ validator: (_rule: any, value: string, callback: (error?: Error) => void) => {
    if (planForm.scheduleMode !== 'scheduled') return callback()
    if (!value) return callback(new Error('请选择计划执行时间'))
    if (new Date(value.replace(' ', 'T')).getTime() <= Date.now()) return callback(new Error('指定时间必须晚于当前时间'))
    callback()
  }, trigger: 'change' }]
}

const activePerformer = computed(() => planForm.performerConfigs[activePerformerIndex.value] || null)
const activeEffectivePostProcessConfig = computed(() => {
  const active = activePerformer.value
  const first = planForm.performerConfigs[0]
  if (activePerformerIndex.value > 0 && active?.inheritFromFirst && first) return first.postProcessConfig
  return active?.postProcessConfig || {
    processTypes: [], subtitleSelector: 0, subtitleConfig: DEFAULT_SUBTITLE_CONFIG, cornerMarkId: null, bannerOverlayId: null
  }
})
const activeCornerMarkUrl = computed(() => cornerMarkOptions.value.find(item => String(item.id) === String(activeEffectivePostProcessConfig.value.cornerMarkId))?.url || '')
const activePreviewProcessTypes = computed(() => planForm.processTypes.filter((type) => {
  if (type === 'subtitle') return true
  if (type === 'corner_mark') return Boolean(activeCornerMarkUrl.value)
  if (type === 'banner_overlay') return Boolean(activeBannerBase64.value)
  return false
}))
const assetPickerTitle = computed(() => ({ binding: '选择绑定关系', human: '选择数字人形象', voice: '选择配音声音' }[assetPicker.type]))
const assetPickerEmptyText = computed(() => ({ binding: '暂无可用绑定关系', human: '暂无可用数字人', voice: '暂无可用配音声音' }[assetPicker.type]))
const filteredScriptOptions = computed(() => {
  const source = scriptSelector.mode === 'library' ? scriptOptions.value : historyOptions.value
  const keyword = scriptSelector.search.trim().toLowerCase()
  if (!keyword) return source
  return source.filter(item => `${item.title} ${item.content} ${item.tags.join(' ')}`.toLowerCase().includes(keyword))
})
const filteredAssetOptions = computed<any[]>(() => {
  const source = assetPicker.type === 'binding' ? bindingOptions.value : assetPicker.type === 'human' ? digitalHumanOptions.value : voiceOptions.value
  const keyword = assetPicker.search.trim().toLowerCase()
  return source.filter((item: any) => {
    if (assetPicker.type === 'human' && assetPicker.gender && item.gender !== assetPicker.gender) return false
    const searchable = assetPicker.type === 'human' ? item.name : `${item.name} ${item.digitalHumanName || ''} ${item.voiceName || ''} ${item.language || ''} ${(item.tags || []).join(' ')}`
    return !keyword || searchable.toLowerCase().includes(keyword)
  })
})
const humanPickerColumns = computed(() => {
  const scale = normalizeHumanPickerScale(humanPickerScale.value)
  if (scale <= 0.75) return 8
  if (scale <= 0.85) return 7
  if (scale <= 1) return 6
  if (scale <= 1.15) return 5
  return 4
})
const humanPickerGridStyle = computed(() => ({ '--human-picker-columns': humanPickerColumns.value } as Record<string, string | number>))

function deepClone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) }
function normalizeHumanPickerScale(value: any) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return DEFAULT_HUMAN_PICKER_SCALE
  return Math.min(1.5, Math.max(0.75, parsed))
}
function normalizeHumanPickerScaleLocked(value: any) {
  return value === true || value === 1 || value === '1' || value === 'true'
}
function getResponseData(response: any): any { return response?.data?.data ?? response?.data ?? {} }
function getPageData(response: any): { items: any[]; total: number } {
  const data = getResponseData(response)
  if (Array.isArray(data)) return { items: data, total: data.length }
  const items = data?.data || data?.items || data?.results || []
  return { items: Array.isArray(items) ? items : [], total: Number(data?.total ?? data?.count ?? items.length) }
}
function responseId(response: any): string | number | null { const data = getResponseData(response); return data?.id ?? data?.planId ?? data?.plan?.id ?? null }
function normalizeStatus(value: any, fallback: StatusKey = 'waiting'): StatusKey {
  const raw = String(value ?? '').trim().toLowerCase()
  if (['draft', 'unsubmitted', '未执行', '草稿'].includes(raw)) return 'draft'
  if (['running', 'processing', 'in_progress', 'post_processing', 'subtitle_processing', 'video_generating', '执行中', '生成中'].includes(raw)) return 'running'
  if (['completed', 'success', 'succeeded', 'done', '已完成', '5', '2'].includes(raw)) return 'completed'
  if (['partial_failed', 'partial-failed', '部分失败'].includes(raw)) return 'partial_failed'
  if (['failed', 'fail', '失败', '执行失败', '-1'].includes(raw)) return 'failed'
  if (['cancelled', 'canceled', '已取消'].includes(raw)) return 'cancelled'
  if (['waiting', 'pending', 'queued', 'submitted', '等待中', '待执行', '0', '1'].includes(raw)) return 'waiting'
  return fallback
}
function normalizeScheduleMode(value: any): ScheduleMode { const raw = String(value ?? '').toLowerCase(); return raw === 'scheduled' ? 'scheduled' : raw === 'overnight' ? 'overnight' : 'immediate' }
function normalizeChild(item: any, index: number): BatchChild {
  const snapshot = item.bindingSnapshot || item.binding_snapshot || {}
  const rawStatus = item.taskStatus ?? item.status ?? item.state
  return {
    id: item.id ?? index, seqNo: Number(item.seqNo ?? item.child_seq ?? index + 1), bindingId: item.bindingId ?? item.binding_id,
    selectionMode: item.selectionMode || snapshot.selectionMode || (item.bindingId ? 'binding' : 'custom'),
    digitalHumanId: snapshot.digitalHumanId ?? snapshot.human?.id ?? null, voiceId: snapshot.voiceId ?? snapshot.voice?.id ?? null,
    audioAssetId: snapshot.audioAssetId ?? item.audioAssetId, audioName: snapshot.audioName || item.audioName || '', audioUrl: snapshot.audioUrl || snapshot.audioA2eUrl || item.audioUrl || '',
    bindingName: snapshot.title || `${snapshot.digitalHumanName || '数字人'} + ${snapshot.voiceName || '配音'}`,
    performerName: snapshot.digitalHumanName || '', digitalHumanName: snapshot.digitalHumanName || '', digitalHumanGender: item.digitalHumanGender || snapshot.digitalHumanGender || '',
    videoName: item.videoName || item.videoOptions?.filename || '', voiceName: snapshot.voiceName || '', statusKey: normalizeStatus(rawStatus),
    createTime: item.createTime || item.create_time, startTime: item.startTime || item.start_time, endTime: item.endTime || item.end_time,
    errorMessage: item.errorMessage || item.error_message || '', videoUrl: item.videoUrl || item.video_url || '',
    coverUrl: item.videoCoverUrl || item.digitalHumanCoverUrl || snapshot.digitalHumanCoverUrl || snapshot.human?.coverUrl || '', videoTaskId: item.videoTaskId,
    retryable: Boolean(item.retryable ?? normalizeStatus(rawStatus) === 'failed'), postProcessConfig: item.postProcessConfig || {}, videoOptions: item.videoOptions || {}
  }
}
function normalizePlan(item: any): BatchPlan {
  const source = item?.plan || item?.detail || item || {}
  const childSource = source.children || item?.children || source.items || []
  const children = childSource.map(normalizeChild).sort((a: BatchChild, b: BatchChild) => a.seqNo - b.seqNo)
  const post = source.postProcessConfig || source.post_process_config || source.postProcessSnapshot || {}
  const script = source.script || source.scriptSnapshot || source.script_snapshot || {}
  return {
    id: source.id ?? source.planId, name: source.planName || source.name || '', statusKey: normalizeStatus(source.taskStatus ?? source.status ?? source.state),
    scheduleMode: normalizeScheduleMode(source.scheduleMode ?? source.dispatchMode), scheduledAt: source.scheduledAt || source.eligibleAt || '',
    createTime: source.createTime || source.created_at, startTime: source.startTime || source.start_time, endTime: source.endTime || source.end_time,
    totalCount: Number(source.totalCount ?? source.childCount ?? children.length), completedCount: Number(source.completedCount ?? source.successCount ?? 0), failedCount: Number(source.failedCount ?? 0),
    script: { source: script.source || 'manual', sourceId: script.sourceId ?? script.id ?? null, title: script.title || '', content: script.content || '' },
    processTypes: post.processTypes || post.process_types || [], cornerMarkId: post.cornerMarkId ?? null, bannerOverlayId: post.bannerOverlayId ?? null, videoOptions: source.videoOptions || {}, children
  }
}

function statusLabel(status: StatusKey) { return ({ draft: '未执行', waiting: '等待中', running: '执行中', completed: '已完成', partial_failed: '部分失败', failed: '失败', cancelled: '已取消' } as Record<StatusKey, string>)[status] }
function statusType(status: StatusKey): 'success' | 'warning' | 'danger' | 'info' | '' { return ({ draft: 'info', waiting: 'info', running: 'warning', completed: 'success', partial_failed: 'danger', failed: 'danger', cancelled: '' } as Record<StatusKey, any>)[status] }
function scheduleModeLabel(mode: ScheduleMode) { return ({ immediate: '立即执行', scheduled: '指定时间', overnight: '夜间预排' } as Record<ScheduleMode, string>)[mode] }
function processTypeLabel(type: string) { return ({ subtitle: '字幕', corner_mark: '角标', banner_overlay: '横幅' } as Record<string, string>)[type] || type }
function formatTime(value?: string | number | null) { if (!value) return '-'; const raw = String(value); if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(raw)) return raw.replace('T', ' ').slice(0, 19); const date = new Date(raw); return Number.isNaN(date.getTime()) ? raw : date.toLocaleString('zh-CN', { hour12: false }).replaceAll('/', '-') }
function truncate(value: string, length: number) { const text = String(value || '').replace(/\s+/g, ' ').trim(); return text.length > length ? `${text.slice(0, length)}…` : text || '-' }
function disablePastDate(date: Date) { return date.getTime() < Date.now() - 60000 }
function canCancelPlan(plan: BatchPlan) { return ['draft', 'waiting', 'running'].includes(plan.statusKey) }
function scheduledTimestamp(value: string) { return value ? new Date(value.includes('T') ? value : value.replace(' ', 'T')).getTime() : Number.NaN }
function scheduledAtInput(value?: string) {
  if (!value) return ''
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return value.replace('T', ' ').slice(0, 19)
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
function scheduledAtPayload() {
  if (planForm.scheduleMode !== 'scheduled' || !planForm.scheduledAt) return null
  const timestamp = scheduledTimestamp(planForm.scheduledAt)
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null
}
function validateScheduleForSubmission() {
  if (planForm.scheduleMode !== 'scheduled') return true
  if (!planForm.scheduledAt) { ElMessage.warning('请选择计划执行时间'); return false }
  const timestamp = scheduledTimestamp(planForm.scheduledAt)
  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) { ElMessage.warning('计划执行时间已过，请重新选择晚于当前时间的时间'); return false }
  return true
}

function createPerformerConfig(inherit = false, selectionMode: PerformerSelectionMode = 'binding'): PerformerConfig {
  const first = planForm.performerConfigs[0]
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2)}`, selectionMode, bindingId: null, digitalHumanId: null, voiceId: null, audioAssetId: null, audioName: '', audioUrl: '', inheritFromFirst: inherit,
    videoOptions: first && inherit ? deepClone(first.videoOptions) : { language: 'zh', videoType: 0 },
    postProcessConfig: first && inherit ? deepClone(first.postProcessConfig) : { processTypes: [...planForm.processTypes], subtitleSelector: planForm.processTypes.includes('subtitle') ? 1 : 0, subtitleConfig: deepClone(DEFAULT_SUBTITLE_CONFIG), cornerMarkId: null, bannerOverlayId: null }
  }
}
function selectedBinding(config: PerformerConfig) { return bindingOptions.value.find(item => String(item.id) === String(config.bindingId)) }
function selectedHuman(config: PerformerConfig) { return digitalHumanOptions.value.find(item => String(item.id) === String(config.digitalHumanId)) }
function firstPerformerVoice(): AssetOption | null {
  const first = planForm.performerConfigs[0]
  if (!first) return null
  if (first.selectionMode === 'binding') {
    const binding = selectedBinding(first)
    return binding?.voiceId == null ? null : { id: binding.voiceId, name: binding.voiceName || '第1项声音', url: binding.voiceUrl || '' }
  }
  return voiceOptions.value.find(item => String(item.id) === String(first.voiceId)) || null
}
function selectedVoice(config: PerformerConfig) {
  if (config.selectionMode === 'first_voice' && config !== planForm.performerConfigs[0]) return firstPerformerVoice()
  return voiceOptions.value.find(item => String(item.id) === String(config.voiceId))
}
function performerCover(config: PerformerConfig) { return config.selectionMode === 'binding' ? selectedBinding(config)?.coverUrl || '' : selectedHuman(config)?.coverUrl || '' }
function performerVoiceUrl(config: PerformerConfig) { return config.selectionMode === 'binding' ? selectedBinding(config)?.voiceUrl || '' : selectedVoice(config)?.url || '' }
function performerSummary(config: PerformerConfig) {
  if (config.selectionMode === 'audio') return `${selectedHuman(config)?.name || '未选形象'} + ${sharedAudio.value[0]?.name || '未选共用音频'}`
  const binding = selectedBinding(config)
  if (config.selectionMode === 'binding') return binding ? `${binding.digitalHumanName} + ${binding.voiceName}` : '未选择绑定关系'
  const summary = `${selectedHuman(config)?.name || '未选形象'} + ${selectedVoice(config)?.name || '未选声音'}`
  if (config.selectionMode === 'first_voice' && config !== planForm.performerConfigs[0]) return `${summary}（跟随第1项）`
  return config.selectionMode === 'first_voice' ? `${summary} · 首项声音` : summary
}
function performerReady(config: PerformerConfig) {
  if (config.selectionMode === 'audio') return Boolean(config.digitalHumanId && sharedAudio.value.length === 1 && sharedAudio.value[0].id)
  if (config.selectionMode === 'binding') return Boolean(config.bindingId)
  if (config.selectionMode === 'first_voice' && config === planForm.performerConfigs[0]) return Boolean(config.digitalHumanId && config.voiceId)
  if (config.selectionMode === 'first_voice') return Boolean(config.digitalHumanId && firstPerformerVoice()?.id)
  return Boolean(config.digitalHumanId && config.voiceId)
}
function firstVoiceHumanLabel() {
  const count = planForm.performerConfigs
    .filter((config, index) => index === 0 || config.selectionMode === 'first_voice')
    .filter(config => config.digitalHumanId != null).length
  return count ? `已选择 ${count} 个数字人` : ''
}
function normalizeBatchSubtitleConfig(rawConfig: any) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const isLegacyBatchDefault = Number(config.font_size) === 10
    && String(config.font_name || '').toLowerCase() === 'microsoft yahei'
    && Number(config.margin_v) === 45
  return deepClone(isLegacyBatchDefault || !Object.keys(config).length ? DEFAULT_SUBTITLE_CONFIG : config)
}
function assetCover(item: any) { return item.coverUrl || '' }
function assetImageKey(item: any) { return `${assetPicker.type}:${String(item.id)}` }
function assetImageUsable(item: any) { return Boolean(assetCover(item)) && !assetImageFailures[assetImageKey(item)] }
function handleAssetImageError(item: any) { assetImageFailures[assetImageKey(item)] = true }
function clearAssetImageFailures() { Object.keys(assetImageFailures).forEach(key => delete assetImageFailures[key]) }
function assetTitle(item: any) { return item.name || item.digitalHumanName || '未命名' }
function assetSubtitle(item: any) {
  if (assetPicker.type === 'binding') return `${item.digitalHumanName} + ${item.voiceName}`
  if (assetPicker.type === 'human') return item.gender === 'male' ? '男' : item.gender === 'female' ? '女' : '未分类'
  return item.language || ''
}

function resetPlanForm() {
  sharedAudio.value = []; audioPickerVisible.value = false
  Object.assign(planForm, { id: null, planName: '', scriptSource: 'manual', scriptId: null, historyId: null, scriptContent: '', performerConfigs: [], scheduleMode: 'immediate', scheduledAt: '', processTypes: [] })
  activePerformerIndex.value = 0
  createFormRef.value?.clearValidate?.()
}
function openCreateDialog(mode: 'manual' | 'audio' = 'manual') { resetPlanForm(); planForm.scriptSource = mode; createDialog.visible = true }
function markScriptManual() { planForm.scriptSource = 'manual'; planForm.scriptId = null; planForm.historyId = null }
function openScriptSelector(mode: 'library' | 'history') { scriptSelector.mode = mode; scriptSelector.search = ''; scriptSelector.visible = true; mode === 'library' ? loadScripts() : loadHistory() }
function handleScriptTabChange(name: string | number) { scriptSelector.mode = String(name) as 'library' | 'history'; scriptSelector.search = ''; scriptSelector.mode === 'library' ? loadScripts() : loadHistory() }
function selectScript(script: ScriptOption) { planForm.scriptSource = scriptSelector.mode; planForm.scriptId = scriptSelector.mode === 'library' ? script.id : null; planForm.historyId = scriptSelector.mode === 'history' ? script.id : null; planForm.scriptContent = script.content; scriptSelector.visible = false; ElMessage.success('脚本已选入') }

async function createDraftPlan() {
  const valid = await createFormRef.value?.validate?.().catch(() => false)
  if (!valid) return
  createDialog.submitting = true
  try {
    const sourceId = planForm.scriptSource === 'library' ? planForm.scriptId : planForm.scriptSource === 'history' ? planForm.historyId : null
    const response = await createVideoBatchPlan({
      planName: planForm.planName.trim(), script: { source: planForm.scriptSource, sourceId, title: '', content: draftIsAudio.value ? '' : planForm.scriptContent.trim() }, performerConfigs: [],
      scheduleMode: planForm.scheduleMode, scheduledAt: planForm.scheduleMode === 'scheduled' ? new Date(planForm.scheduledAt.replace(' ', 'T')).toISOString() : null,
      videoOptions: { language: 'zh', videoType: 0 },
      postProcessConfig: { processTypes: [...planForm.processTypes] }
    })
    const id = responseId(response)
    if (id === null) throw new Error('创建成功但未返回计划 ID')
    createDialog.visible = false
    await loadPlanList()
    await openDetail({ id } as BatchPlan)
    ElMessage.success('计划已创建，请配置数字人执行项')
  } catch (error: any) { ElMessage.error(error?.message || '计划创建失败') } finally { createDialog.submitting = false }
}

function fillPlanForm(plan: BatchPlan) {
  const audio = isAudioPlan(plan)
  sharedAudio.value = audio ? restoreSharedAudio(plan.children) : []
  planForm.id = plan.id; planForm.planName = plan.name; planForm.scriptSource = audio ? 'audio' : (plan.script?.source as ScriptSource) || 'manual'; planForm.scriptId = plan.script?.source === 'library' ? plan.script.sourceId ?? null : null; planForm.historyId = plan.script?.source === 'history' ? plan.script.sourceId ?? null : null; planForm.scriptContent = audio ? '' : plan.script?.content || ''
  planForm.scheduleMode = plan.scheduleMode; planForm.scheduledAt = scheduledAtInput(plan.scheduledAt); planForm.processTypes = audio ? [] : [...plan.processTypes]
  planForm.performerConfigs = plan.children.map((child) => ({
    key: String(child.id), selectionMode: child.selectionMode as PerformerSelectionMode || (child.bindingId ? 'binding' : 'custom'), bindingId: child.bindingId ?? null, digitalHumanId: child.digitalHumanId ?? null, voiceId: child.voiceId ?? null,
    audioAssetId: child.audioAssetId ?? null, audioName: child.audioName || '', audioUrl: child.audioUrl || '',
    inheritFromFirst: false, videoOptions: { language: 'zh', videoType: Number(child.videoOptions?.video_type ?? child.videoOptions?.videoType ?? 0) === 1 ? 1 : 0 },
    postProcessConfig: { processTypes: [...plan.processTypes], subtitleSelector: plan.processTypes.includes('subtitle') ? 1 : 0, subtitleConfig: normalizeBatchSubtitleConfig(child.postProcessConfig?.subtitleConfig || child.postProcessConfig?.subtitle_config), cornerMarkId: child.postProcessConfig?.cornerMarkId ?? child.postProcessConfig?.corner_mark_id ?? null, bannerOverlayId: child.postProcessConfig?.bannerOverlayId ?? child.postProcessConfig?.banner_overlay_id ?? null }
  }))
  const first = planForm.performerConfigs[0]
  planForm.performerConfigs.forEach((config, index) => {
    if (index === 0 || !first) return
    config.inheritFromFirst = JSON.stringify(config.videoOptions) === JSON.stringify(first.videoOptions)
      && JSON.stringify(config.postProcessConfig) === JSON.stringify(first.postProcessConfig)
  })
  if (planForm.performerConfigs.slice(1).some(config => config.selectionMode === 'first_voice') && first) first.selectionMode = 'first_voice'
  if (audio) {
    planForm.performerConfigs.forEach(config => { config.bindingId = null; config.voiceId = null; config.inheritFromFirst = false; config.postProcessConfig = { processTypes: [], subtitleSelector: 0, subtitleConfig: {}, cornerMarkId: null, bannerOverlayId: null } })
    if (plan.children.length && !sharedAudio.value.length) ElMessage.warning('原执行项音频不一致或快照不完整，请重新选择一条共用音频后保存')
  }
  if (!planForm.performerConfigs.length) planForm.performerConfigs = [createPerformerConfig(false, audio ? 'audio' : 'binding')]
  activePerformerIndex.value = 0
}
function addPerformer() {
  if (draftIsAudio.value) { openAssetPicker('human'); return }
  if (planForm.performerConfigs.length >= 50) return
  const followFirstVoice = planForm.performerConfigs[0]?.selectionMode === 'first_voice'
  planForm.performerConfigs.push(createPerformerConfig(followFirstVoice, followFirstVoice ? 'first_voice' : 'custom'))
  activePerformerIndex.value = planForm.performerConfigs.length - 1
}
function removePerformer(index: number) { if (planForm.performerConfigs.length <= 1) return; planForm.performerConfigs.splice(index, 1); activePerformerIndex.value = Math.max(0, Math.min(index, planForm.performerConfigs.length - 1)) }
function resetPerformerSelection(config: PerformerConfig) { config.bindingId = null; config.digitalHumanId = null; config.voiceId = null }
function setSharedAudio(audios: AudioAsset[]) {
  sharedAudio.value = audios.slice(0, 1)
  const audio = sharedAudio.value[0]
  planForm.performerConfigs.forEach(config => { config.audioAssetId = audio?.id ?? null; config.audioName = audio?.name || ''; config.audioUrl = audio?.url || '' })
}
async function confirmDraftReplacement(message: string) {
  try { await ElMessageBox.confirm(message, '替换执行项配置', { type: 'warning', confirmButtonText: '确认替换', cancelButtonText: '保留原配置' }); return true }
  catch { return false }
}
async function handleSelectionModeChange(value: PerformerSelectionMode) {
  const config = activePerformer.value
  if (!config || config.selectionMode === value) return
  if (value === 'audio' || draftIsAudio.value) {
    const id = planForm.id
    if (!await confirmDraftReplacement('切换文案/音频模式将替换本计划全部执行项，并清空脚本、声音及增强设置；计划名称、ID和排期保持不变。是否继续？')) return
    if (id !== planForm.id || !detail.visible || activePerformer.value !== config) return
    stopVoicePreview(); audioPickerVisible.value = false; sharedAudio.value = []
    planForm.scriptSource = value === 'audio' ? 'audio' : 'manual'
    planForm.scriptId = null; planForm.historyId = null; planForm.scriptContent = ''; planForm.processTypes = []
    planForm.performerConfigs = [createPerformerConfig(false, value)]
    activePerformerIndex.value = 0
    refreshActivePreview()
    return
  }
  if (activePerformerIndex.value === 0 && planForm.performerConfigs.length > 1 && (value === 'first_voice' || planForm.performerConfigs.some(item => item.selectionMode === 'first_voice'))) {
    if (!await confirmDraftReplacement('切换首项模式会替换当前多选执行项队列，是否继续？')) return
    if (activePerformer.value !== config || !detail.visible) return
  }
  config.selectionMode = value
  resetPerformerSelection(config)
  if (activePerformerIndex.value === 0 && value === 'first_voice') {
    planForm.performerConfigs.splice(1)
    config.inheritFromFirst = false
  } else if (activePerformerIndex.value === 0 && value !== 'first_voice') {
    const retained = planForm.performerConfigs.slice(1).filter(item => item.selectionMode !== 'first_voice')
    planForm.performerConfigs.splice(1, planForm.performerConfigs.length - 1, ...retained)
  }
}
function clearAllPerformers() {
  if (!planForm.performerConfigs.length) return
  planForm.performerConfigs.splice(0)
  if (draftIsAudio.value) planForm.performerConfigs.push(createPerformerConfig(false, 'audio'))
  activePerformerIndex.value = 0
  activePreviewFrame.value = ''
  activeBannerBase64.value = ''
  ElMessage.success('已清空数字人执行项')
}
function handleInheritanceChange(value: string | number | boolean) {
  if (value && activePerformer.value && planForm.performerConfigs[0]) {
    activePerformer.value.videoOptions = deepClone(planForm.performerConfigs[0].videoOptions)
    activePerformer.value.postProcessConfig = deepClone(planForm.performerConfigs[0].postProcessConfig)
  }
}
function updateActiveSubtitleConfig(value: any) {
  if (!activePerformer.value || (activePerformerIndex.value > 0 && activePerformer.value.inheritFromFirst)) return
  const nextConfig = deepClone(value)
  const currentConfig = activePerformer.value.postProcessConfig.subtitleConfig || {}
  // 预览成功后子组件会回传当前配置；内容未变化时不能替换对象，
  // 否则 initialConfig 监听会再次渲染，形成连续预览请求。
  if (JSON.stringify(currentConfig) === JSON.stringify(nextConfig)) return
  activePerformer.value.postProcessConfig.subtitleConfig = nextConfig
}

function validateDraftForSave() {
  if (planForm.scheduleMode === 'scheduled' && (!planForm.scheduledAt || !Number.isFinite(scheduledTimestamp(planForm.scheduledAt)))) { ElMessage.warning('请选择有效的计划执行时间'); return false }
  if (planForm.performerConfigs.length > 50) { ElMessage.warning('数字人执行项最多 50 个'); return false }
  if (draftIsAudio.value) {
    try { audioDraftPayload(audioConfigsForSave(), sharedAudio.value) } catch (error: any) { ElMessage.warning(error.message); return false }
  } else if (planForm.performerConfigs.some(config => config.selectionMode === 'audio')) { ElMessage.warning('同一计划不能混合文案和音频执行项'); return false }
  else if (!planForm.scriptContent.trim()) { ElMessage.warning('请输入本计划共用脚本'); return false }
  else if (detail.plan && isAudioPlan(detail.plan) && planForm.performerConfigs.some(config => !performerReady(config))) { ElMessage.warning('从音频切回文案后，请选完人和声音再保存，避免混合两种执行项'); return false }
  return true
}
function validateDraftForSubmission() {
  if (!planForm.performerConfigs.length) { ElMessage.warning('请至少添加一个数字人执行项'); return false }
  if (!validateDraftForSave() || !validateScheduleForSubmission()) return false
  const missing = planForm.performerConfigs.findIndex(config => !performerReady(config))
  if (missing >= 0) { activePerformerIndex.value = missing; ElMessage.warning(`请完整选择执行项 ${missing + 1} 的数字人和${draftIsAudio.value ? '共用音频' : '声音'}`); return false }
  if (draftIsAudio.value) return true
  const first = planForm.performerConfigs[0]
  if (planForm.processTypes.includes('subtitle') && !Object.keys(first.postProcessConfig.subtitleConfig || {}).length) { activePerformerIndex.value = 0; ElMessage.warning('请先完成第1项字幕设置'); return false }
  if (planForm.processTypes.includes('corner_mark') && !first.postProcessConfig.cornerMarkId) { activePerformerIndex.value = 0; ElMessage.warning('请先为第1项选择角标'); return false }
  if (planForm.processTypes.includes('corner_mark') && !cornerMarkOptions.value.find(item => String(item.id) === String(first.postProcessConfig.cornerMarkId))?.url) { activePerformerIndex.value = 0; ElMessage.warning('所选角标缺少图片地址，请重新上传角标'); return false }
  if (planForm.processTypes.includes('banner_overlay') && !first.postProcessConfig.bannerOverlayId) { activePerformerIndex.value = 0; ElMessage.warning('请先为第1项选择横幅'); return false }
  if (planForm.processTypes.includes('banner_overlay') && !bannerOverlayOptions.value.find(item => String(item.id) === String(first.postProcessConfig.bannerOverlayId))?.url) { activePerformerIndex.value = 0; ElMessage.warning('所选横幅缺少图片地址，请重新生成横幅'); return false }
  return true
}
function audioConfigsForSave() {
  // The sole empty editor is a UI placeholder, not an executable child.
  return planForm.performerConfigs.length === 1 && !planForm.performerConfigs[0].digitalHumanId ? [] : planForm.performerConfigs
}
function buildDraftPayload() {
  if (draftIsAudio.value) return { ...audioDraftPayload(audioConfigsForSave(), sharedAudio.value), scheduleMode: planForm.scheduleMode, scheduledAt: scheduledAtPayload() }
  const first = planForm.performerConfigs[0]
  const allPerformersReady = Boolean(first) && planForm.performerConfigs.every(performerReady)
  const configs = planForm.performerConfigs.map((config, index) => {
    const effectiveVideo = index > 0 && config.inheritFromFirst ? deepClone(first.videoOptions) : deepClone(config.videoOptions)
    const effectivePost = index > 0 && config.inheritFromFirst ? deepClone(first.postProcessConfig) : deepClone(config.postProcessConfig)
    effectivePost.processTypes = [...planForm.processTypes]
    if (config.selectionMode === 'binding') return { selectionMode: 'binding', bindingId: config.bindingId, videoOptions: effectiveVideo, postProcessConfig: effectivePost }
    if (index === 0 && config.selectionMode === 'first_voice') return { selectionMode: 'custom', digitalHumanId: config.digitalHumanId, voiceId: config.voiceId, videoOptions: effectiveVideo, postProcessConfig: effectivePost }
    if (config.selectionMode === 'first_voice') return { selectionMode: 'first_voice', digitalHumanId: config.digitalHumanId, videoOptions: effectiveVideo, postProcessConfig: effectivePost }
    return { selectionMode: 'custom', digitalHumanId: config.digitalHumanId, voiceId: config.voiceId, videoOptions: effectiveVideo, postProcessConfig: effectivePost }
  })
  const payload: Record<string, any> = {
    script: { source: planForm.scriptSource, sourceId: planForm.scriptSource === 'library' ? planForm.scriptId : planForm.scriptSource === 'history' ? planForm.historyId : null, content: planForm.scriptContent.trim() },
    videoOptions: deepClone(first?.videoOptions || { language: 'zh', videoType: 0 }),
    postProcessConfig: { processTypes: [...planForm.processTypes] },
    scheduleMode: planForm.scheduleMode,
    scheduledAt: scheduledAtPayload()
  }
  if (allPerformersReady || !configs.length) payload.performerConfigs = configs
  return payload
}
async function saveDraftConfiguration(notify = true) {
  if (!detail.plan || !validateDraftForSave()) return false
  if (audioStartUncertainIds.has(String(detail.plan.id))) { ElMessage.warning('提交结果未确认，请先刷新详情，勿覆盖或重复提交'); return false }
  detail.saving = true
  try {
    const hasIncompletePerformer = planForm.performerConfigs.some(config => !performerReady(config))
    await updateVideoBatchPlan(detail.plan.id, buildDraftPayload())
    if (notify) ElMessage.success(!draftIsAudio.value && hasIncompletePerformer ? '计划设置已保存；执行项选完人和声音后再保存' : '草稿配置已保存')
    await refreshDetail(); await loadPlanList(); return true
  } catch (error: any) { ElMessage.error(error?.message || '草稿保存失败'); return false } finally { detail.saving = false }
}
async function saveAndStartPlan() {
  if (!detail.plan || detail.starting || audioStartUncertainIds.has(String(detail.plan.id)) || !validateDraftForSubmission()) return
  const planId = detail.plan.id
  let submitted = false
  detail.starting = true
  try {
    const saved = await saveDraftConfiguration(false)
    if (!saved) return
    await ElMessageBox.confirm(`将提交 ${planForm.performerConfigs.length} 个视频任务，是否继续？`, '提交执行', { type: 'warning', confirmButtonText: '提交', cancelButtonText: '返回配置' })
    if (!validateScheduleForSubmission()) return
    if (!detail.visible || detail.plan?.id !== planId) return
    submitted = true
    await startVideoBatchPlan(planId); ElMessage.success('计划已提交执行'); await refreshDetail(); await loadPlanList()
  } catch (error: any) { if (error !== 'cancel' && error !== 'close') { if (submitted) audioStartUncertainIds.add(String(planId)); ElMessage.error(error?.message || '提交结果未确认，请刷新详情') } } finally { detail.starting = false }
}

async function loadCreatorOptions() {
  if (!canFilterTaskCreator.value || creatorOptionsLoading.value) return
  creatorOptionsLoading.value = true
  try {
    const response = await getUserList({ page: 1, pageSize: 200, search: { status: 'active' } })
    const { items } = getPageData(response)
    creatorOptions.value = items
      .filter((item: any) => item?.userId != null && item?.username)
      .sort((left: any, right: any) => String(left.name || left.username).localeCompare(String(right.name || right.username), 'zh-CN'))
  } catch (error: any) {
    creatorOptions.value = []
    ElMessage.error(error?.message || '成员列表加载失败')
  } finally {
    creatorOptionsLoading.value = false
  }
}

function handlePlanFilterChange() {
  appliedPlanKeyword.value = searchKeyword.value.trim()
  planPage.value = 1
  loadPlanList()
}

async function loadPlanList(options: { silent?: boolean } = {}) {
  if (options.silent && activeListRequest) return
  const requestId = ++listRequestSequence
  activeListRequest = requestId
  if (!options.silent) listLoading.value = true
  try {
    const search: Record<string, any> = {}
    if (appliedPlanKeyword.value) search.planName = appliedPlanKeyword.value
    if (canFilterTaskCreator.value && selectedCreatorUserId.value != null) search.creatorUserId = selectedCreatorUserId.value
    const response = await getVideoBatchPlanList(planPage.value, planPageSize.value, search, { hideLoading: true, silentError: options.silent })
    if (requestId !== activeListRequest) return
    const page = getPageData(response)
    planList.value = page.items.map(normalizePlan)
    planTotal.value = page.total
  } catch (error: any) {
    if (!options.silent && requestId === activeListRequest) ElMessage.error(error?.message || '计划加载失败')
  } finally {
    if (requestId === activeListRequest) {
      activeListRequest = 0
      if (!options.silent) listLoading.value = false
    }
  }
}
async function openDetail(row: BatchPlan) {
  if (String(detail.plan?.id || '') !== String(row.id)) { childNameQuery.value = ''; childGenderQuery.value = ''; selectedChildIds.value = []; applyChildFilters() }
  detail.visible = true; detail.loading = true; detail.plan = null
  try {
    const response = await getVideoBatchPlanDetail(row.id)
    const plan = normalizePlan(getResponseData(response))
    detail.plan = plan; detail.children = plan.children
    selectedChildIds.value = selectedChildIds.value.filter(id => plan.children.some(child => String(child.id) === id && child.videoUrl))
    if (plan.statusKey !== 'draft') audioStartUncertainIds.delete(String(plan.id))
    if (plan.statusKey === 'draft') {
      fillPlanForm(plan)
      if (isAudioPlan(plan)) await loadHumans()
      else await loadResources(true)
      await nextTick(); refreshActivePreview()
    }
  } catch (error: any) { detail.visible = false; ElMessage.error(error?.message || '计划详情加载失败') }
  finally { detail.loading = false }
}
async function refreshDetail() { if (detail.plan) await openDetail(detail.plan) }
function stopVoicePreview() {
  const audio = voiceAudio
  voiceAudio = null
  if (!audio) return
  audio.pause()
  audio.currentTime = 0
}
function closeDetail() { audioPickerVisible.value = false; assetPicker.visible = false; activePreviewFrame.value = ''; activeBannerBase64.value = ''; previewLoadSequence += 1; stopVoicePreview() }
async function cancelPlan(row: BatchPlan) { try { await ElMessageBox.confirm(row.statusKey === 'draft' ? '取消后，该草稿将不能继续配置或提交。' : '取消后，尚未投递的子任务不会再进入通道。', '取消计划', { type: 'warning' }); await cancelVideoBatchPlan(row.id); ElMessage.success('计划已取消'); await loadPlanList(); if (detail.visible) await refreshDetail() } catch (error: any) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '取消失败') } }
async function deletePlan(row: BatchPlan) { try { await ElMessageBox.confirm('删除未提交计划后不可恢复。', '删除计划', { type: 'warning' }); await deleteVideoBatchPlan(row.id); ElMessage.success('计划已删除'); await loadPlanList() } catch (error: any) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '删除失败') } }
async function retryChild(row: BatchChild) {
  const id = String(row.id)
  if (!row.retryable || retryingChildIds.has(id)) return
  const planId = detail.plan?.id
  retryingChildIds.add(id)
  try {
    await retryVideoBatchChild(row.id)
    ElMessage.success('失败任务已重新进入队列')
    // Different rows can retry concurrently; refreshDetail temporarily clears detail.plan.
    retryDetailRefresh = retryDetailRefresh.catch(() => undefined).then(async () => {
      if (detail.visible && detail.plan?.id === planId) await refreshDetail()
    })
    await retryDetailRefresh
  } catch (error) {
    if (error instanceof VideoRetryError) ElMessage.error(error.message)
  } finally {
    retryingChildIds.delete(id)
  }
}

async function loadScripts() {
  if (resourcesLoaded.scripts) return
  const generation = tenantResourceGeneration
  const response = await getScriptPaginateList(1, 200)
  if (generation !== tenantResourceGeneration) return
  const { items } = getPageData(response)
  scriptOptions.value = items.map((item: any) => ({ id: item.scriptId ?? item.id, title: item.scriptTitle || item.title || '未命名脚本', content: item.scriptContent || item.content || '', tags: Array.isArray(item.scriptTags || item.tags) ? item.scriptTags || item.tags : String(item.scriptTags || item.tags || '').split('|').filter(Boolean), createTime: item.createTime || item.create_time }))
  resourcesLoaded.scripts = true
}
async function loadHistory() {
  if (resourcesLoaded.history) return
  const generation = tenantResourceGeneration
  const response = await getScriptHistoryList(1, 200)
  if (generation !== tenantResourceGeneration) return
  const { items } = getPageData(response)
  historyOptions.value = items.map((item: any) => ({ id: item.taskId ?? item.id, title: '', content: item.taskContent || item.content || '', tags: [], createTime: item.usedTime || item.createTime || item.create_time }))
  resourcesLoaded.history = true
}
async function loadBindings() {
  if (resourcesLoaded.bindings) return
  const generation = tenantResourceGeneration
  const response = await getBindingList(1, 200)
  if (generation !== tenantResourceGeneration) return
  const { items } = getPageData(response)
  bindingOptions.value = items.map((item: any) => ({ id: item.id ?? item.bindingId, name: item.title || item.name || `${item.digitalHumanName || '数字人'} + ${item.voiceName || '配音'}`, digitalHumanId: item.digitalHumanId ?? item.digital_human_id ?? null, voiceId: item.voiceId ?? item.voice_id ?? null, digitalHumanName: item.digitalHumanName || '', voiceName: item.voiceName || '', coverUrl: item.digitalHumanCoverUrl || item.coverUrl || '', voiceUrl: item.voiceUrl || '' })).filter((item: any) => item.id != null)
  resourcesLoaded.bindings = true
}
async function loadHumans(force = false) {
  if (resourcesLoaded.humans && !force) return
  const generation = tenantResourceGeneration
  const [humanResponse, preferenceResponse] = await Promise.all([getDigitalHumanList(), getDigitalHumanPickerPreference()])
  if (generation !== tenantResourceGeneration) return
  const data = getResponseData(humanResponse)
  const preference = getResponseData(preferenceResponse)
  const items = Array.isArray(data) ? data : data?.data || data?.items || []
  humanPickerScale.value = normalizeHumanPickerScale(preference?.displayScale ?? preference?.display_scale ?? items[0]?.displayScale ?? items[0]?.display_scale)
  humanPickerScaleLocked.value = normalizeHumanPickerScaleLocked(preference?.displayScaleLocked ?? preference?.display_scale_locked ?? items[0]?.displayScaleLocked ?? items[0]?.display_scale_locked)
  digitalHumanOptions.value = items.map((item: any) => ({ id: item.id ?? item.digitalHumanId, name: item.digitalHumanName || item.name || '未命名数字人', coverUrl: item.coverUrl || item.imageUrl || '', videoUrl: item.videoUrl || '', gender: String(item.gender || '').toLowerCase(), tags: String(item.title || '').split('|').map((tag: string) => tag.trim()).filter(Boolean) })).filter((item: any) => item.id != null)
  resourcesLoaded.humans = true
}
async function loadVoices() {
  if (resourcesLoaded.voices) return
  const generation = tenantResourceGeneration
  const response = await getVoiceList()
  if (generation !== tenantResourceGeneration) return
  const data = getResponseData(response)
  const items = Array.isArray(data) ? data : data?.data || data?.items || []
  voiceOptions.value = items.map((item: any) => ({ id: item.id ?? item.voiceId, name: item.voiceName || item.name || '未命名声音', url: item.voiceUrl || item.url || '', language: item.language || '' })).filter((item: any) => item.id != null)
  resourcesLoaded.voices = true
}
async function loadCorners(force = false) {
  if (resourcesLoaded.corners && !force) return
  const generation = tenantResourceGeneration
  const response = await getCornerMarkList()
  if (generation !== tenantResourceGeneration) return
  const data = getResponseData(response)
  const items = Array.isArray(data) ? data : data?.data || data?.items || []
  cornerMarkOptions.value = items.map((item: any) => ({ id: item.id ?? item.cornerMarkId, name: item.name || item.title || '未命名角标', url: item.photoUrl || item.photo_url || item.imageUrl || item.image_url || item.url || '' })).filter((item: any) => item.id != null)
  resourcesLoaded.corners = true
}
async function loadBanners(force = false) {
  if (resourcesLoaded.banners && !force) return
  const generation = tenantResourceGeneration
  const response = await getBannerOverlayList(1, 200)
  if (generation !== tenantResourceGeneration) return
  const { items } = getPageData(response)
  bannerOverlayOptions.value = items.map((item: any) => ({ id: item.id ?? item.bannerOverlayId, name: item.name || item.title || '未命名横幅', url: item.outputUrl || item.output_url || item.overlayUrl || item.overlay_url || item.imageUrl || item.image_url || '' })).filter((item: any) => item.id != null)
  resourcesLoaded.banners = true
}
async function loadResources(refreshEnhancements = false) { await Promise.all([loadScripts(), loadHistory(), loadBindings(), loadHumans(), loadVoices(), loadCorners(refreshEnhancements), loadBanners(refreshEnhancements)]) }

async function openAssetPicker(type: AssetPickerType) {
  audioHumanPicker.value = draftIsAudio.value && type === 'human'
  assetPicker.type = type
  assetPicker.search = ''
  assetPicker.gender = ''
  assetPicker.multi = audioHumanPicker.value || (type === 'human' && activePerformerIndex.value === 0 && activePerformer.value?.selectionMode === 'first_voice')
  selectedHumanIds.value = assetPicker.multi
    ? planForm.performerConfigs
      .filter((config, index) => audioHumanPicker.value || index === 0 || config.selectionMode === 'first_voice')
      .map(config => String(config.digitalHumanId))
      .filter(id => id !== 'null')
    : []
  assetPicker.visible = true
  if (type === 'binding') await loadBindings()
  else if (type === 'human') {
    await loadHumans(true)
  } else await loadVoices()
}
function resetAssetPickerState() { audioHumanPicker.value = false; assetPicker.multi = false; selectedHumanIds.value = []; humanPickerPreferenceSaving.value = false; stopVoicePreview() }
function resetTenantScopedResources() {
  tenantResourceGeneration += 1
  Object.assign(resourcesLoaded, { scripts: false, history: false, bindings: false, humans: false, voices: false, corners: false, banners: false })
  scriptOptions.value = []
  historyOptions.value = []
  bindingOptions.value = []
  digitalHumanOptions.value = []
  voiceOptions.value = []
  cornerMarkOptions.value = []
  bannerOverlayOptions.value = []
  humanPickerScale.value = 1
  humanPickerScaleLocked.value = false
  clearAssetImageFailures()
  stopVoicePreview()
  assetPicker.visible = false
  resetAssetPickerState()
}
function selectAsset(item: any) {
  if (!activePerformer.value && !audioHumanPicker.value) return
  if (assetPicker.multi && assetPicker.type === 'human') {
    const id = String(item.id)
    if (audioHumanPicker.value && !selectedHumanIds.value.includes(id) && selectedHumanIds.value.length >= 50) { ElMessage.warning('最多选择50个形象'); return }
    selectedHumanIds.value = selectedHumanIds.value.includes(id) ? selectedHumanIds.value.filter(value => value !== id) : [...selectedHumanIds.value, id]
    return
  }
  if (assetPicker.type === 'binding') activePerformer.value.bindingId = item.id
  else if (assetPicker.type === 'human') activePerformer.value.digitalHumanId = item.id
  else activePerformer.value.voiceId = item.id
  assetPicker.visible = false
  refreshActivePreview()
}
async function saveHumanPickerPreference() {
  humanPickerPreferenceSaving.value = true
  try {
    const response = await updateDigitalHumanPickerPreference({
      displayScale: normalizeHumanPickerScale(humanPickerScale.value),
      displayScaleLocked: normalizeHumanPickerScaleLocked(humanPickerScaleLocked.value)
    })
    const data = getResponseData(response)
    humanPickerScale.value = normalizeHumanPickerScale(data?.displayScale ?? humanPickerScale.value)
    humanPickerScaleLocked.value = normalizeHumanPickerScaleLocked(data?.displayScaleLocked ?? humanPickerScaleLocked.value)
  } catch (error: any) {
    ElMessage.error(error?.message || '数字人展示偏好保存失败')
  } finally {
    humanPickerPreferenceSaving.value = false
  }
}
async function toggleHumanPickerScaleLock() {
  humanPickerScaleLocked.value = !humanPickerScaleLocked.value
  await saveHumanPickerPreference()
}
async function confirmMultiHumanSelection() {
  if (!selectedHumanIds.value.length) { ElMessage.warning('请至少选择一个数字人'); return }
  if (selectedHumanIds.value.length > 50) { ElMessage.warning('最多选择50个形象'); return }
  if (audioHumanPicker.value) {
    const selected = selectedHumanIds.value.map(id => digitalHumanOptions.value.find(item => String(item.id) === id))
    if (selected.some(item => !item)) { ElMessage.warning('部分形象不可用，请重新选择'); return }
    const id = planForm.id
    const previous = planForm.performerConfigs
    const nextIds = new Set(selectedHumanIds.value)
    const removesConfigured = previous.some(config => config.digitalHumanId != null && !nextIds.has(String(config.digitalHumanId)))
    if (removesConfigured && !await confirmDraftReplacement('新的形象选择将移除未勾选的执行项，所有形象仍共用当前音频。是否继续？')) return
    if (id !== planForm.id || !draftIsAudio.value || !assetPicker.visible) return
    planForm.performerConfigs = selected.map(item => {
      const existing = previous.find(config => String(config.digitalHumanId) === String(item!.id))
      const config = existing || createPerformerConfig(false, 'audio')
      config.digitalHumanId = item!.id
      return config
    })
    setSharedAudio(sharedAudio.value)
    activePerformerIndex.value = 0
    assetPicker.visible = false
    refreshActivePreview()
    return
  }
  const previous = planForm.performerConfigs
  if (previous.some(config => config.digitalHumanId || config.bindingId || config.voiceId)) {
    if (!await confirmDraftReplacement('确认后将覆盖当前执行项队列，后续声音跟随第1项。是否继续？')) return
    if (previous !== planForm.performerConfigs || !assetPicker.visible) return
  }
  const first = planForm.performerConfigs[0] || createPerformerConfig(false, 'first_voice')
  const nextConfigs: PerformerConfig[] = []
  first.selectionMode = 'first_voice'
  first.bindingId = null
  first.digitalHumanId = selectedHumanIds.value[0]
  first.inheritFromFirst = false
  nextConfigs.push(first)
  selectedHumanIds.value.slice(1).forEach((id) => {
    const config = createPerformerConfig(true, 'first_voice')
    config.digitalHumanId = id
    nextConfigs.push(config)
  })
  planForm.performerConfigs.splice(0, planForm.performerConfigs.length, ...nextConfigs)
  activePerformerIndex.value = 0
  assetPicker.visible = false
  ElMessage.success(`已覆盖为 ${nextConfigs.length} 个执行项，后续声音跟随第1项`)
  refreshActivePreview()
}
function playVoice(url: string, name: string) { if (!url) return; stopVoicePreview(); voiceAudio = new Audio(url); voiceAudio.play().catch(() => ElMessage.info(`无法试听${name || '该声音'}`)) }
async function blobToDataUrl(blob: Blob) { return await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onloadend = () => resolve(String(reader.result || '')); reader.onerror = reject; reader.readAsDataURL(blob) }) }
async function loadImageBase64(url: string) { if (!url) return ''; const response = await downloadFileByProxy(url); const blob = response?.data instanceof Blob ? response.data : null; return blob ? await blobToDataUrl(blob) : '' }
async function refreshActivePreview() { const sequence = ++previewLoadSequence; activePreviewFrame.value = ''; activeBannerBase64.value = ''; const config = activePerformer.value; if (!config || draftIsAudio.value) return; const cover = performerCover(config); const bannerUrl = bannerOverlayOptions.value.find(item => String(item.id) === String(activeEffectivePostProcessConfig.value.bannerOverlayId))?.url || ''; const [frame, banner] = await Promise.all([cover ? loadImageBase64(cover).catch(() => '') : Promise.resolve(''), bannerUrl ? loadImageBase64(bannerUrl).catch(() => '') : Promise.resolve('')]); if (sequence === previewLoadSequence) { activePreviewFrame.value = frame; activeBannerBase64.value = banner } }

function openVideoPreview(child: BatchChild) { stopPreview(); try { preview.sourceUrl = directVideoUrl(child.videoUrl); preview.taskId = child.videoTaskId || child.id; preview.title = `${child.digitalHumanName || '数字人'} · 视频预览`; preview.visible = true; preview.url = preview.sourceUrl } catch (error: any) { ElMessage.error(error?.message || '视频预览失败') } }
function handleVideoPreviewError() { if (!preview.visible || preview.fallbackUsed || !preview.sourceUrl) return; preview.fallbackUsed = true; preview.loading = false; ElMessage.error(layoutStore.getUserInfo.isPlatformSuperAdmin === true ? '视频直连预览失败，请检查 TOS 公网访问配置' : '视频预览失败，请稍后重试或联系管理员') }
function downloadChild(child: BatchChild) { try { downloadVideoDirect(child.videoUrl); ElMessage.info('已交给浏览器直连下载') } catch (error: any) { ElMessage.error(error?.message || '下载失败') } }
async function downloadPlanVideos(scope: 'all' | 'selected') {
  if (zipVisible.value) return
  const children = scope === 'selected' ? selectedChildren.value : downloadableChildren.value
  if (!children.length) return
  zipVisible.value = true
  try {
    await downloadVideoZip(children.map(child => ({
      url: child.videoUrl!, taskId: child.videoTaskId || child.id,
      taskName: `${child.digitalHumanName || '数字人'}（第 ${child.seqNo} 条）`,
      fileName: `${String(child.seqNo).padStart(2, '0')}-${child.digitalHumanName || '数字人'}-${child.id}.mp4`
    })), `batch-plan-${detail.plan?.id || 'videos'}-${scope}.zip`, state => Object.assign(zipProgress, state))
  } catch (error: any) {
    if (error?.code === 'DOWNLOAD_CANCELLED') return
    ElMessage.error(error?.message || '批量下载失败')
  } finally {
    zipVisible.value = false
  }
}
function stopPreview() { previewVideo.value?.pause(); preview.url = ''; preview.sourceUrl = ''; preview.fallbackUsed = false; preview.loading = false }
function handlePageSizeChange(size: number) { planPageSize.value = size; planPage.value = 1; loadPlanList() }
function refreshPlanListWhenVisible() { if (document.visibilityState === 'visible') loadPlanList({ silent: true }) }

watch(activePerformerIndex, () => refreshActivePreview())
watch(() => activeEffectivePostProcessConfig.value.bannerOverlayId, () => refreshActivePreview())
watch(() => planForm.processTypes, (types) => { planForm.performerConfigs.forEach(config => { config.postProcessConfig.processTypes = [...types]; config.postProcessConfig.subtitleSelector = types.includes('subtitle') ? 1 : 0 }) }, { deep: true })
onMounted(() => {
  loadPlanList()
  loadCreatorOptions()
  listRefreshTimer = window.setInterval(refreshPlanListWhenVisible, 10000)
  document.addEventListener('visibilitychange', refreshPlanListWhenVisible)
})
watch(() => layoutStore.getUserInfo.tenantId, () => {
  resetTenantScopedResources()
  resetPlanForm()
  createDialog.visible = false
  audioPickerVisible.value = false
  detail.visible = false
  detail.plan = null
  detail.children = []
  const restored = restorePlanList() || restoredPlanTenantId === Number(layoutStore.getCurrentTenant?.id || 0)
  restoredPlanTenantId = 0
  if (!restored) {
    selectedCreatorUserId.value = null
    appliedPlanKeyword.value = ''
    planPage.value = 1
  }
  creatorOptions.value = []
  loadCreatorOptions()
  loadPlanList()
})
onUnmounted(() => {
  unregisterPlanListState()
  unregisterPlanEditBlocker()
  activeListRequest = 0
  if (listRefreshTimer !== null) window.clearInterval(listRefreshTimer)
  document.removeEventListener('visibilitychange', refreshPlanListWhenVisible)
  stopPreview(); stopVoicePreview()
})
</script>

<style scoped>
.batch-plan-page { width: 100%; min-height: 100%; box-sizing: border-box; padding: clamp(16px, 2vw, 28px); background: #f5f7fb; color: #26364d; }
.page-hero, .filter-card, .table-card, .child-table-card { width: 100%; box-sizing: border-box; background: #fff; border: 1px solid #e7edf5; border-radius: 14px; box-shadow: 0 5px 18px rgba(38,55,88,.04); }
.page-hero { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:clamp(20px,3vw,32px); }
.hero-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:10px; }
.hero-actions :deep(.el-button + .el-button) { margin-left:0; }
.eyebrow { color:#7b8aa1; font-size:12px; letter-spacing:.08em; }
h1, .detail-title-row h2 { margin:7px 0 0; color:#1f2d43; font-size:clamp(22px,2vw,29px); }
.page-hero p, .detail-title-row p { margin:7px 0 0; color:#8c9ab0; font-size:13px; }
.filter-card { margin-top:16px; padding:14px 16px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
.filter-fields { min-width:0; flex:1; display:flex; align-items:center; gap:12px; }
.search-input { width:min(100%, 360px); }
.creator-filter { width:min(100%, 260px); }
.search-input :deep(.el-input__wrapper) { align-items:center; }
.search-input :deep(.el-input__prefix), .search-input :deep(.el-input__prefix-inner) { height:100%; display:flex; align-items:center; justify-content:center; }
.search-input :deep(.el-input__prefix-inner .el-icon) { margin:0; line-height:1; align-self:center; }
.table-card { margin-top:16px; overflow:hidden; }
.plan-name { border:0; padding:0; background:transparent; color:#177ddc; cursor:pointer; font:inherit; font-weight:700; }
.plan-id { color:#9ba8ba; font-size:12px; margin-top:3px; }
.script-cell { color:#69788e; }
.time-cell { display:inline-block; color:#596a80; font-size:12px; line-height:1.45; }
.progress-cell { display:grid; gap:6px; min-width:90px; }
.row-actions { display:flex; align-items:center; justify-content:center; flex-wrap:nowrap; gap:12px; white-space:nowrap; }
.row-actions :deep(.el-button) { margin-left:0; }
.pagination-bar { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:16px; color:#7b8aa1; }
.create-form { max-height:72vh; overflow:auto; padding-right:8px; }
.form-grid { display:grid; gap:16px; }
.form-grid-two { grid-template-columns:repeat(2,minmax(0,1fr)); }
.w-full { width:100%; }
.create-section { margin-top:12px; padding:18px; border:1px solid #e5ebf4; border-radius:12px; background:#fbfcfe; }
.section-heading-row { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; margin-bottom:14px; }
.child-download-actions { display:flex; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; color:#7b8aa1; font-size:12px; }
.child-download-actions :deep(.el-button + .el-button) { margin-left:0; }
.section-heading-row p, .block-title span { margin:4px 0 0; color:#8a98ac; font-size:12px; }
.required, .enhancement-label em { color:#f56c6c; font-style:normal; }
.script-actions { display:flex; gap:8px; }
.script-form-item { margin:0; }
.selected-script-source { margin-top:10px; color:#67916d; font-size:12px; }
.feature-checkboxes { display:flex; flex-wrap:wrap; gap:10px; }
.detail-page { padding:0 4px 6px; }
.detail-title-row { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding-bottom:9px; border-bottom:1px solid #edf1f6; }
.detail-title-row h2 { font-size:23px; margin-top:3px; }
.detail-title-row p { margin-top:3px; }
.plan-summary { display:grid; grid-template-columns:minmax(240px,.8fr) minmax(410px,1.35fr) minmax(430px,1.3fr); gap:9px; margin:9px 0 11px; }
.summary-card { min-width:0; padding:10px 12px; background:#f7f9fc; border:1px solid #edf1f6; border-radius:10px; }
.summary-title { display:block; color:#8290a4; font-size:12px; font-weight:600; }
.plan-summary p { margin:5px 0 0; line-height:1.5; max-height:48px; overflow:auto; }
.plan-settings-summary { display:grid; grid-template-columns:minmax(190px,.8fr) minmax(250px,1.2fr); align-items:start; gap:14px; }
.summary-setting-block { min-width:0; display:grid; gap:6px; }
.summary-feature-checkboxes { display:flex; align-items:center; flex-wrap:wrap; gap:10px; }
.summary-feature-checkboxes :deep(.el-checkbox) { margin-right:0; }
.summary-schedule-mode { display:flex; flex-wrap:wrap; }
.summary-setting-block :deep(.el-date-editor) { width:100%; }
.time-summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin-top:6px; }
.time-summary-grid>div { min-width:0; padding:6px 8px; border:1px solid #e5eaf2; border-radius:7px; background:#fff; display:grid; gap:2px; }
.time-summary-grid small { color:#8a98ac; font-size:12px; }
.time-summary-grid strong { color:#35465d; font-size:13px; font-weight:500; line-height:1.5; overflow-wrap:anywhere; }
.summary-tags { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }.summary-tags em{color:#9ba8ba;font-style:normal;}
.draft-workspace { display:grid; grid-template-columns:minmax(220px,16%) minmax(0,84%); gap:10px; min-height:0; }
.performer-sidebar, .performer-editor { border:1px solid #e3e9f2; border-radius:12px; background:#fff; }
.performer-sidebar { padding:9px; align-self:stretch; max-height:calc(100vh - 286px); overflow:auto; }
.sidebar-heading { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:2px 2px 8px; }
.sidebar-heading>div:first-child { display:grid; gap:2px; }.sidebar-heading span{font-size:12px;color:#8492a6;}.sidebar-actions{display:flex;align-items:center;gap:5px;}
.performer-nav-item { width:100%; display:grid; grid-template-columns:34px minmax(0,1fr) 16px; align-items:center; gap:8px; padding:7px 8px; margin-bottom:6px; border:1px solid #e4eaf3; border-radius:9px; background:#fff; text-align:left; cursor:pointer; }
.performer-nav-item.active { border-color:#409eff; background:#f0f7ff; box-shadow:0 0 0 2px rgba(64,158,255,.08); }
.performer-nav-item img, .nav-placeholder { width:34px; height:42px; border-radius:6px; object-fit:cover; background:#edf1f6; display:flex; align-items:center; justify-content:center; color:#aab5c4; }
.nav-main { min-width:0; display:grid; gap:4px; }.nav-main small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#7f8da1;}.ready-icon{color:#26a269;}.remove-active{width:100%;}
.performer-editor { min-width:0; padding:11px 12px; }
.editor-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; padding-bottom:9px; border-bottom:1px solid #edf1f6; }
.editor-heading>div { display:flex; align-items:center; gap:12px; }.editor-heading h3{margin:0;}.editor-heading p{margin:4px 0 0;color:#8b98aa;font-size:12px;}
.step-badge { width:30px; height:30px; border-radius:50%; background:#409eff; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:700; }
.editor-layout { display:grid; grid-template-columns:minmax(0,1fr) minmax(285px,31%); gap:10px; margin-top:10px; align-items:start; }
.editor-form-panel { min-width:0; }
.performer-selection-modes { display:flex; flex-wrap:wrap; gap:8px; width:100%; }
.performer-selection-modes :deep(.el-radio-button) { flex:0 0 auto; margin:0; }
.performer-selection-modes :deep(.el-radio-button__inner) { display:flex; align-items:center; justify-content:center; min-height:36px; box-sizing:border-box; padding:8px 12px; border:1px solid var(--el-border-color, #dcdfe6); border-radius:6px; white-space:normal; line-height:18px; box-shadow:none; }
.performer-selection-modes :deep(.el-radio-button.is-active .el-radio-button__inner) { border-color:var(--el-color-primary, #409eff); }
.preview-panel { padding:11px; border:1px solid #e5ebf3; border-radius:10px; background:#fff; }
.config-collapse { border:1px solid #e5ebf3; border-radius:10px; overflow:hidden; background:#fbfcfe; }
.config-collapse :deep(.el-collapse-item__header) { min-height:42px; height:auto; padding:0 12px; background:#fbfcfe; }
.config-collapse :deep(.el-collapse-item__wrap) { background:#fff; }
.config-collapse :deep(.el-collapse-item__content) { padding:10px 12px 12px; }
.collapse-title { min-width:0; flex:1; display:flex; align-items:center; justify-content:space-between; gap:12px; padding-right:8px; }
.collapse-title span { color:#8a98ac; font-size:12px; font-weight:400; }
.block-title, .preview-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
.picker-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin-top:9px; }.single-picker{grid-template-columns:1fr;}
.selection-preview-strip { display:flex; align-items:center; gap:8px; margin-top:8px; padding:6px 8px; border-radius:8px; background:#f0f7ff; }
.selection-preview-strip img { width:38px; height:48px; object-fit:cover; border-radius:6px; }.selection-preview-strip span{min-width:0;flex:1;}
.form-grid label { display:grid; gap:7px; color:#64748b; font-size:12px; }
.enhancement-block-title { display:grid; justify-content:start; gap:4px; }
.enhancement-block-title span { margin:0; line-height:1.6; }
.enhancement-row { display:grid; grid-template-columns:72px minmax(0,1fr); align-items:start; gap:10px; margin-top:6px; }
.enhancement-row + .enhancement-row { padding-top:8px; border-top:1px dashed #dfe6ef; }
.enhancement-label { color:#44546a; font-size:13px; font-weight:600; line-height:1.5; }
.enhancement-control { display:grid; gap:7px; width:100%; }
.enhancement-control .el-select { width:100%; }
.asset-empty-warning { display:block; color:#8a98ac; font-size:12px; line-height:1.6; }
.subtitle-note { margin-top:8px; padding-top:8px; border-top:1px dashed #dfe6ef; color:#6d7d92; font-size:12px; line-height:1.5; }
.preview-panel { position:sticky; top:0; }.preview-heading{min-width:0;flex-wrap:nowrap;margin-bottom:8px;}.preview-heading strong{white-space:nowrap;font-size:15px;}.preview-heading span{flex:0 0 auto;color:#6f8096;font-size:12px;line-height:22px;padding:0 8px;border-radius:999px;background:#f0f4f9;white-space:nowrap;}
.cover-preview { width:min(100%,270px); aspect-ratio:9/16; margin:0 auto; border-radius:9px; overflow:hidden; background:#eef2f6; display:flex; align-items:center; justify-content:center; }.cover-preview.landscape{aspect-ratio:16/9;width:100%;}.cover-preview img{width:100%;height:100%;object-fit:cover;}.cover-preview>div{display:grid;place-items:center;gap:10px;color:#9aa7b8;}.cover-preview .el-icon{font-size:36px;}.preview-help{text-align:center;color:#98a5b6;font-size:11px;margin:7px 0 0;}
.detail-footer-actions { display:flex; align-items:center; justify-content:flex-end; gap:10px; }
:global(.batch-detail-drawer .el-drawer__header) { margin-bottom:0; padding:13px 18px 10px; }
:global(.batch-detail-drawer .el-drawer__body) { padding:8px 16px; }
:global(.batch-detail-drawer .el-drawer__footer) { padding:10px 18px; border-top:1px solid #e8edf4; box-shadow:0 -4px 14px rgba(31,45,67,.06); }
.asset-picker-toolbar { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:14px; }
.asset-picker-filters { display:flex; flex:1 1 0; align-items:center; gap:10px; min-width:0; }
.asset-gender-filter { flex:0 0 120px; width:120px; }
.selector-search { width:min(100%,360px); margin-bottom:0; }
.asset-picker-filters .selector-search { flex:0 1 360px; width:360px; min-width:0; }
.selector-search :deep(.el-input__wrapper) { align-items:center; }
.selector-search :deep(.el-input__prefix), .selector-search :deep(.el-input__prefix-inner) { height:100%; display:flex; align-items:center; justify-content:center; }
.selector-search :deep(.el-input__prefix-inner .el-icon) { margin:0; line-height:1; align-self:center; }
.asset-display-size-control { display:flex; align-items:center; gap:10px; min-width:420px; padding:6px 8px; border:1px solid #e1e8f1; border-radius:8px; background:#fbfdff; color:#536174; font-size:12px; }
.asset-display-size-control>span:first-child { flex:0 0 auto; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.asset-display-size-control :deep(.el-slider) { flex:1; min-width:130px; }
.asset-display-size-value { flex:0 0 42px; color:#536174; text-align:right; }
.asset-display-size-control .el-button { flex:0 0 auto; min-width:74px; }
.asset-display-size-hint { margin:-4px 0 10px; padding:7px 10px; border-radius:6px; background:#f1fbfa; color:#4b6d73; font-size:12px; }
.asset-grid { --human-picker-columns:6; display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); column-gap:14px; row-gap:14px; align-items:start; justify-content:start; max-height:60vh; overflow:auto; padding:4px; transition:grid-template-columns .28s cubic-bezier(.2,.8,.2,1); }
.asset-grid-human { grid-template-columns:repeat(var(--human-picker-columns),minmax(0,1fr)); }
.asset-card { position:relative; width:100%; min-width:0; padding:10px; border:1px solid #e1e8f1; border-radius:10px; background:#fff; display:grid; gap:8px; text-align:left; cursor:pointer; overflow:hidden; transition:width .28s cubic-bezier(.2,.8,.2,1), border-color .18s ease, box-shadow .18s ease; }
.asset-card-reflow-move { transition:transform .34s cubic-bezier(.2,.8,.2,1), width .28s cubic-bezier(.2,.8,.2,1); }
.asset-card-reflow-enter-active { animation:asset-card-fly-up .34s cubic-bezier(.2,.8,.2,1) both; }
@keyframes asset-card-fly-up { from { opacity:0; transform:translateY(18px) scale(.96); } to { opacity:1; transform:translateY(0) scale(1); } }
.asset-card:hover { border-color:#409eff; box-shadow:0 5px 16px rgba(64,158,255,.12); }
.asset-card-selected { border-color:#0f8f86; background:#f1fbfa; box-shadow:0 0 0 2px rgba(15,143,134,.12); }
.asset-card-visual { width:100%; aspect-ratio:3/4; overflow:hidden; border-radius:8px; background:#eef2f6; display:flex; align-items:center; justify-content:center; }
.asset-card-visual img { width:100%; height:100%; object-fit:cover; }
.asset-card-placeholder { width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:#a7b2c1; font-size:34px; }
.asset-card strong,.asset-card small { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.asset-card small { color:#8390a3; }
.asset-card .el-button { justify-self:start; }
.asset-selection-check { position:absolute; top:16px; left:16px; width:20px; height:20px; display:grid; place-items:center; border:1px solid #c4d0de; border-radius:4px; background:#fff; color:#fff; }
.asset-selection-check.checked { border-color:#0f8f86; background:#0f8f86; }
.asset-picker-footer { display:flex; align-items:center; justify-content:space-between; gap:16px; color:#6f8096; font-size:12px; }
.asset-picker-footer>div { display:flex; gap:8px; flex:0 0 auto; }
.child-table-card { padding:16px; }.child-cover{width:52px;height:66px;object-fit:cover;border-radius:7px;}.video-preview-wrap video{width:100%;max-height:72vh;object-fit:contain;background:#000;}
.child-filters { display:flex; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; color:#7b8aa1; font-size:12px; }
.child-filters :deep(.el-input) { width:min(100%, 280px); }
.child-filters :deep(.el-select) { width:130px; }
@media (max-width:1450px){.plan-summary{grid-template-columns:minmax(220px,.8fr) minmax(390px,1.25fr)}.time-summary{grid-column:1/-1}.time-summary-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.editor-layout{grid-template-columns:minmax(0,1fr) minmax(280px,36%)}.asset-grid:not(.asset-grid-human){grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:980px){.draft-workspace{grid-template-columns:1fr}.performer-sidebar{display:flex;gap:8px;overflow:auto;max-height:none}.sidebar-heading{min-width:150px}.performer-nav-item{min-width:210px}.editor-layout{grid-template-columns:1fr}.preview-panel{position:static}.form-grid-two,.form-grid-three,.plan-settings-summary{grid-template-columns:1fr}.time-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.asset-picker-toolbar{flex-direction:column}.asset-picker-filters{width:100%;flex:0 0 auto}.asset-display-size-control{width:100%;min-width:0}.asset-grid:not(.asset-grid-human){grid-template-columns:repeat(3,minmax(0,1fr))}}
</style>
