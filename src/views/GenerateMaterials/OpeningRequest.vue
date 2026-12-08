<template>
  <div class="opening-request-page">
    <div class="page-head">
      <div>
        <h1>{{ isAssistant ? '片头需求任务' : '我的片头需求' }}</h1>
      </div>
      <el-button v-if="!isAssistant && viewMode === 'list'" type="primary" @click="openCreate">
        发起工单
      </el-button>
    </div>

    <div class="stat-row">
      <el-card v-for="item in statCards" :key="item.label" shadow="never" class="stat-card">
        <div class="stat-label">{{ item.label }}</div>
        <div class="stat-value">{{ item.value }}</div>
      </el-card>
    </div>

    <el-card v-if="viewMode === 'list'" shadow="never">
      <div class="toolbar">
        <el-form :inline="true" :model="query" size="small">
          <el-form-item label="状态">
            <el-select v-model="query.status" clearable placeholder="全部状态" style="width: 130px">
              <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="关键词">
            <el-input v-model="query.keyword" clearable placeholder="工单号/品/人员" style="width: 220px" />
          </el-form-item>
          <el-form-item label="创建时间">
            <el-date-picker
              v-model="query.createTimeRange"
              type="datetimerange"
              unlink-panels
              range-separator="至"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              format="YYYY-MM-DD HH"
              value-format="YYYY-MM-DD HH:00:00"
              popper-class="opening-hour-range-picker"
              :disabled-minutes="disableOpeningRequestMinutes"
              style="width: 310px"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="loadList">查询</el-button>
            <el-button @click="resetQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <el-table :data="tableData" border stripe row-key="id" class="request-table">
        <el-table-column prop="requestNo" label="工单号" width="160" />
        <el-table-column prop="productName" label="品" width="140">
          <template #default="{ row }">
            <el-tag effect="plain">{{ row.productName || '-' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :prop="isAssistant ? 'requesterName' : 'assigneeName'" :label="isAssistant ? '需求人' : '接收人'" width="120">
          <template #default="{ row }">{{ isAssistant ? row.requesterName : (row.assigneeName || '-') }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" effect="plain">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="创建时间" width="170" />
        <el-table-column prop="receiveTime" label="接收时间" width="170">
          <template #default="{ row }">{{ row.receiveTime || '-' }}</template>
        </el-table-column>
        <el-table-column prop="completeTime" label="完成时间" width="170">
          <template #default="{ row }">{{ row.completeTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="具体需求" min-width="220">
          <template #default="{ row }">
            <el-tooltip
              :content="row.requirement || ''"
              :disabled="!row.requirement"
              placement="top"
              effect="dark"
              popper-class="opening-requirement-tooltip"
            >
              <div class="requirement-cell-text">{{ row.requirement || '-' }}</div>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="260" fixed="right" align="center">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openDetail(row)">查看</el-button>
            <template v-if="isAssistant">
              <el-button v-if="row.status === 'pending'" size="small" text type="primary" @click="receive(row)">接收</el-button>
              <el-button v-if="row.status === 'pending' || row.status === 'processing'" size="small" text type="danger" @click="openReturn(row)">退回</el-button>
              <el-button v-if="row.status === 'processing'" size="small" text type="success" @click="openComplete(row)">完成</el-button>
            </template>
            <template v-else>
              <el-button
                v-if="canReinitiateRequest(row)"
                size="small"
                class="reinitiate-button"
                :loading="row._reinitiating"
                @click="reinitiateRequest(row)"
              >
                重新发起
              </el-button>
              <el-button
                v-if="canEditRequest(row) && row.status === 'pending'"
                size="small"
                text
                type="warning"
                @click="withdrawRequest(row)"
              >
                撤回
              </el-button>
              <el-button
                v-if="canEditRequest(row) && (row.status === 'draft' || row.status === 'needs_info' || row.status === 'withdrawn')"
                size="small"
                text
                type="primary"
                @click="editRequest(row)"
              >
                {{ row.status === 'draft' ? '编辑草稿' : (row.status === 'withdrawn' ? '重新编辑' : '补充需求') }}
              </el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          background
          layout="total, sizes, prev, pager, next"
          :total="total"
          :current-page="page"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>

    <el-card v-else shadow="never" class="form-card">
      <template #header>
        <div class="card-head">
          <span>{{ form.id ? '编辑片头需求' : '发起片头需求' }}</span>
          <el-button @click="backToList">返回列表</el-button>
        </div>
      </template>
      <el-form ref="requestFormRef" :model="form" :rules="rules" label-width="120px">
        <div class="reference-source-section">
          <div class="reference-source-head">
            <span>参考来源 <em>*</em></span>
            <strong>已选 {{ form.referenceType.length }} 类 / {{ referenceMaterialCount }} 条资料</strong>
          </div>
          <div class="reference-source-cards">
            <div
              v-for="item in referenceSourceOptions"
              :key="item.value"
              class="reference-source-card"
              :class="{ selected: hasReferenceType(item.value), active: isActiveReferenceType(item.value) }"
              @click="selectReferencePanel(item.value)"
            >
              <el-checkbox
                :model-value="hasReferenceType(item.value)"
                @click.stop
                @change="setReferenceTypeSelected(item.value, $event)"
              />
              <div>
                <strong>{{ item.label }}</strong>
                <p>{{ item.description }}</p>
              </div>
            </div>
          </div>

          <div v-if="form.referenceType.length" class="reference-workbench">
            <div class="reference-tabs">
              <button
                v-for="item in selectedReferenceSourceOptions"
                :key="item.value"
                type="button"
                :class="{ active: isActiveReferenceType(item.value) }"
                @click="activeReferenceType = item.value"
              >
                {{ item.label }} {{ referenceTypeCount(item.value) }}
              </button>
            </div>

            <div class="reference-workbench-body">
              <div class="reference-editor-pane">
                <div v-if="isActiveReferenceType(REFERENCE_LINK)" class="reference-input-panel">
                  <div v-for="(_url, index) in form.referenceUrl" :key="index" class="reference-link-row">
                    <el-input v-model="form.referenceUrl[index]" placeholder="粘贴参考视频链接" />
                    <el-button v-if="form.referenceUrl.length > 1" type="danger" plain @click="removeReferenceUrl(index)">删除</el-button>
                  </div>
                  <el-button class="reference-add-button" @click="addReferenceUrl">+ 添加视频链接</el-button>
                </div>

                <el-upload
                  v-if="isActiveReferenceType(REFERENCE_VIDEO)"
                  class="reference-drag-upload"
                  drag
                  action="#"
                  :auto-upload="false"
                  multiple
                  :accept="VIDEO_ACCEPT"
                  :file-list="videoUploadFiles"
                  :on-change="handleVideoUploadChange"
                  :on-remove="handleVideoUploadChange"
                >
                  <el-icon class="upload-icon"><UploadFilled /></el-icon>
                  <div class="upload-main-text">点击或拖拽上传视频</div>
                  <div class="upload-sub-text">支持 MP4，可一次选择多个文件</div>
                </el-upload>

                <el-upload
                  v-if="isActiveReferenceType(REFERENCE_SCREENSHOT)"
                  class="reference-drag-upload"
                  drag
                  action="#"
                  :auto-upload="false"
                  multiple
                  :accept="IMAGE_ACCEPT"
                  :file-list="screenshotUploadFiles"
                  :on-change="handleScreenshotUploadChange"
                  :on-remove="handleScreenshotUploadChange"
                >
                  <el-icon class="upload-icon"><UploadFilled /></el-icon>
                  <div class="upload-main-text">点击或拖拽上传截图</div>
                  <div class="upload-sub-text">支持 JPG、PNG，多张截图按上传顺序展示</div>
                </el-upload>
              </div>

              <aside class="reference-preview-pane">
                <h4>资料预览</h4>
                <div class="reference-preview-scroll">
                  <div v-if="isActiveReferenceType(REFERENCE_LINK) && !normalizedFormReferenceUrls.length" class="preview-empty">
                    添加视频链接后，将在这里预览
                  </div>
                  <el-carousel
                    v-if="isActiveReferenceType(REFERENCE_LINK) && normalizedFormReferenceUrls.length"
                    height="178px"
                    indicator-position="none"
                    :autoplay="false"
                    :loop="normalizedFormReferenceUrls.length > 1"
                    :arrow="normalizedFormReferenceUrls.length > 1 ? 'hover' : 'never'"
                  >
                    <el-carousel-item v-for="(url, index) in normalizedFormReferenceUrls" :key="`link-${index}`">
                      <div class="material-preview-card">
                        <video v-if="inferReferenceMediaType(url) === 'video'" :src="url" controls controlsList="nodownload"></video>
                        <div v-else class="material-preview-placeholder"><el-icon><Link /></el-icon><span>链接视频预览</span></div>
                        <footer><span>链接 {{ index + 1 }}</span><small>{{ index + 1 }} / {{ normalizedFormReferenceUrls.length }}</small></footer>
                      </div>
                    </el-carousel-item>
                  </el-carousel>
                  <div v-if="isActiveReferenceType(REFERENCE_VIDEO) && !videoReferencePreviewItems.length" class="preview-empty">
                    上传视频后，将在这里预览
                  </div>
                  <el-carousel
                    v-if="isActiveReferenceType(REFERENCE_VIDEO) && videoReferencePreviewItems.length"
                    height="178px"
                    indicator-position="none"
                    :autoplay="false"
                    :loop="videoReferencePreviewItems.length > 1"
                    :arrow="videoReferencePreviewItems.length > 1 ? 'hover' : 'never'"
                  >
                    <el-carousel-item v-for="(item, index) in videoReferencePreviewItems" :key="item.key">
                      <div class="material-preview-card">
                        <video :src="item.url" controls controlsList="nodownload"></video>
                        <footer><span>视频 {{ index + 1 }}</span><small>{{ formatFileSize(item.size) }} · {{ index + 1 }} / {{ videoReferencePreviewItems.length }}</small></footer>
                      </div>
                    </el-carousel-item>
                  </el-carousel>
                  <div v-if="isActiveReferenceType(REFERENCE_SCREENSHOT) && !screenshotReferencePreviewItems.length" class="preview-empty">
                    上传截图后，将在这里预览
                  </div>
                  <el-carousel
                    v-if="isActiveReferenceType(REFERENCE_SCREENSHOT) && screenshotReferencePreviewItems.length"
                    height="178px"
                    indicator-position="none"
                    :autoplay="false"
                    :loop="screenshotReferencePreviewItems.length > 1"
                    :arrow="screenshotReferencePreviewItems.length > 1 ? 'hover' : 'never'"
                  >
                    <el-carousel-item v-for="(item, index) in screenshotReferencePreviewItems" :key="item.key">
                      <div class="material-preview-card screenshot">
                        <el-image
                          :src="item.url"
                          fit="contain"
                          :preview-src-list="screenshotReferencePreviewItems.map(preview => preview.url)"
                          :initial-index="index"
                          preview-teleported
                          hide-on-click-modal
                          alt="参考截图"
                        />
                        <span class="image-zoom-hint" title="放大预览"><el-icon><FullScreen /></el-icon></span>
                        <el-button
                          class="preview-download-button"
                          circle
                          :icon="Download"
                          title="下载图片"
                          @click.stop="downloadOpeningMedia(item.url, item.name || `截图${index + 1}`, 'image')"
                        />
                        <footer><span>截图 {{ index + 1 }}</span><small>{{ index + 1 }} / {{ screenshotReferencePreviewItems.length }}</small></footer>
                      </div>
                    </el-carousel-item>
                  </el-carousel>
                </div>
              </aside>
            </div>
          </div>
        </div>
        <el-form-item label="所需生成的品" prop="productName">
          <el-radio-group v-model="form.productCode" class="product-radio-group" @change="handleProductChange">
            <el-radio-button v-for="item in productOptions" :key="item.value" :label="item.value">
              {{ item.label }}
            </el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="具体需求内容" prop="requirement">
          <el-input
            v-model="form.requirement"
            type="textarea"
            :rows="7"
            placeholder="例如：生成 9:16 竖版吸睛片头，写实拍摄，中景，镜头静止；第一秒出现产品，第三秒前带出痛点。"
          />
        </el-form-item>
        <el-alert v-if="form.supplementNote" title="需补充说明" type="warning" :closable="false" class="mb-16">
          <template #default>{{ form.supplementNote }}</template>
        </el-alert>
        <el-form-item>
          <el-button @click="backToList">取消</el-button>
          <el-button @click="saveDraft">保存草稿</el-button>
          <el-button type="primary" @click="submitRequest">提交工单</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-dialog v-model="detailDialog.visible" title="查看工单" width="1100px" custom-class="opening-detail-dialog">
      <RequestDetail v-if="detailDialog.row" :key="detailDialog.row.id" :row="detailDialog.row" :status-text="statusText" :status-tag-type="statusTagType" />
      <template v-if="canReinitiateRequest(detailDialog.row)" #footer>
        <el-button @click="detailDialog.visible = false">关闭</el-button>
        <el-button class="reinitiate-button" :loading="detailDialog.row?._reinitiating" @click="reinitiateRequest(detailDialog.row)">
          重新发起
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="returnDialog.visible" title="退回需补充" width="1100px" custom-class="opening-detail-dialog opening-action-dialog">
      <RequestDetail v-if="returnDialog.row" :key="returnDialog.row.id" :row="returnDialog.row" compact :status-text="statusText" :status-tag-type="statusTagType" />
      <el-form label-width="90px" class="dialog-form">
        <el-form-item label="补充说明">
          <div class="recent-tags">
            <el-button v-for="item in recentSupplement" :key="item" size="small" @click="appendSupplement(item)">
              {{ item }}
            </el-button>
          </div>
          <el-input
            v-model="returnDialog.supplementNote"
            type="textarea"
            :rows="5"
            placeholder="例如：素材不足；画面断片"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="returnDialog.visible = false">取消</el-button>
        <el-button type="danger" @click="confirmReturn">退回需补充</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="completeDialog.visible" title="完成工单" width="1040px" custom-class="opening-detail-dialog opening-action-dialog opening-complete-dialog">
      <RequestDetail
        v-if="completeDialog.row"
        :key="completeDialog.row.id"
        :row="completeDialog.row"
        compact
        hide-references
        hide-results
        :status-text="statusText"
        :status-tag-type="statusTagType"
      />
      <div class="result-head">
        <span>生成结果链接与备注</span>
        <el-button type="primary" plain @click="addResult">添加结果链接</el-button>
      </div>
      <div class="result-workbench">
        <div class="result-list">
          <el-card v-for="(item, index) in completeDialog.results" :key="index" shadow="never" class="result-card">
            <template #header>
              <div class="card-head">
                <span>结果 {{ index + 1 }}</span>
                <el-button v-if="completeDialog.results.length > 1" text type="danger" @click="removeResult(index)">删除</el-button>
              </div>
            </template>
            <el-form label-width="64px">
              <el-form-item label="链接">
                <el-input
                  v-model="item.resultUrl"
                  placeholder="https://aic.oceanengine.com/share/video?code=..."
                  @blur="resolveOpeningMedia(item.resultUrl)"
                />
              </el-form-item>
              <el-form-item label="备注">
                <el-input
                  v-model="item.remark"
                  type="textarea"
                  :rows="2"
                  placeholder="非必填，例如：优先使用这条"
                />
              </el-form-item>
            </el-form>
          </el-card>
        </div>
        <aside class="result-preview-pane">
          <div class="result-preview-head">
            <strong>结果预览</strong>
            <span>{{ completeResultPreviewItems.length }} 条</span>
          </div>
          <div v-if="!completeResultPreviewItems.length" class="result-preview-empty">填写结果链接后，将在这里预览</div>
          <el-carousel
            v-else
            height="180px"
            indicator-position="none"
            :autoplay="false"
            :loop="completeResultPreviewItems.length > 1"
            :arrow="completeResultPreviewItems.length > 1 ? 'hover' : 'never'"
          >
            <el-carousel-item v-for="(item, index) in completeResultPreviewItems" :key="`${item.url}-${item.sourceIndex}`">
              <div class="result-preview-card">
                <video v-if="item.type === 'video'" :src="item.previewUrl" controls controlsList="nodownload"></video>
                <template v-else-if="item.type === 'image'">
                  <el-image
                    :src="item.previewUrl"
                    fit="contain"
                    :preview-src-list="completeResultPreviewItems.filter(preview => preview.type === 'image').map(preview => preview.previewUrl)"
                    :initial-index="completeResultPreviewItems.filter(preview => preview.type === 'image').findIndex(preview => preview.sourceIndex === item.sourceIndex)"
                    preview-teleported
                    hide-on-click-modal
                  />
                  <span class="image-zoom-hint" title="放大预览"><el-icon><FullScreen /></el-icon></span>
                </template>
                <a v-else :href="item.url" target="_blank" rel="noopener noreferrer" class="result-link-preview">
                  <el-icon><Link /></el-icon>
                  <span>打开结果链接</span>
                </a>
                <el-button
                  v-if="item.type === 'image' || item.type === 'video'"
                  :class="['preview-download-button', { 'video-only-download': item.type === 'video' }]"
                  circle
                  :icon="Download"
                  :title="item.type === 'video' ? '下载视频' : '下载图片'"
                  @click.stop="downloadOpeningMedia(item.url, `结果${item.sourceIndex + 1}`, item.type)"
                />
                <footer>
                  <span>结果 {{ item.sourceIndex + 1 }}</span>
                  <small>{{ item.remark || `${index + 1} / ${completeResultPreviewItems.length}` }}</small>
                </footer>
              </div>
            </el-carousel-item>
          </el-carousel>
        </aside>
      </div>
      <template #footer>
        <el-button @click="completeDialog.visible = false">取消</el-button>
        <el-button @click="saveResults">保存，暂不完成</el-button>
        <el-button type="primary" @click="confirmComplete">完成工单</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, defineComponent, h, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElButton, ElCarousel, ElCarouselItem, ElImage, ElMessage, ElMessageBox } from 'element-plus'
import { Download, FullScreen, Link, UploadFilled } from '@element-plus/icons-vue'
import { useLayoutStore } from '/@/store/modules/layout'
import { getDictionaryEntryPage, getDictionaryPage } from '/@/api/system/dictionary'
import { downloadFileByProxy } from '/@/api/material'
import {
  completeOpeningRequest,
  getOpeningRequestPage,
  getOpeningRequestRecentSupplement,
  getOpeningRequestStats,
  receiveOpeningRequest,
  reinitiateOpeningRequest,
  resolveOpeningRequestMedia,
  returnOpeningRequest,
  saveOpeningRequestDraft,
  saveOpeningRequestResults,
  submitOpeningRequest,
  withdrawOpeningRequest
} from '/@/api/material/openingRequest'

const OPENING_PRODUCT_DICT = 'opening_product'
const ASSISTANT_ROLE = 'ai_material_helper'
const VIDEO_ACCEPT = 'video/mp4,.mp4'
const IMAGE_ACCEPT = 'image/jpeg,image/png,.jpg,.jpeg,.png'
const REFERENCE_LINK = 'link'
const REFERENCE_VIDEO = 'video'
const REFERENCE_SCREENSHOT = 'screenshot'
const referenceSourceOptions = [
  { value: REFERENCE_LINK, label: '视频链接', description: '适合投放页、共享链接、平台直链，可录入多条。' },
  { value: REFERENCE_VIDEO, label: '上传视频', description: '用于本地样片、竞品片段，支持多文件。' },
  { value: REFERENCE_SCREENSHOT, label: '上传截图', description: '用于画面风格、产品露出和分镜参考。' }
]
const OPENING_REQUEST_DISABLED_MINUTES = Array.from({ length: 59 }, (_item, index) => index + 1)

function disableOpeningRequestMinutes() {
  return OPENING_REQUEST_DISABLED_MINUTES
}

const layoutStore = useLayoutStore()
const viewMode = ref<'list' | 'form'>('list')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const tableData = ref<any[]>([])
const productOptions = ref<any[]>([])
const recentSupplement = ref<string[]>([])
const videoUploadFiles = ref<any[]>([])
const screenshotUploadFiles = ref<any[]>([])
const referencePreviewItems = ref<any[]>([])
const stats = ref<any>({})
const requestFormRef = ref()
const activeReferenceType = ref<string>(REFERENCE_LINK)

const query = reactive({
  status: '',
  keyword: '',
  createTimeRange: [] as string[]
})

const form = reactive<any>({
  id: '',
  referenceType: [REFERENCE_LINK] as string[],
  referenceUrl: [''] as string[],
  referenceFiles: [],
  productCode: '',
  productName: '',
  requirement: '',
  supplementNote: ''
})

const detailDialog = reactive<any>({ visible: false, row: null })
const returnDialog = reactive<any>({ visible: false, row: null, supplementNote: '' })
const completeDialog = reactive<any>({ visible: false, row: null, results: [{ resultUrl: '', remark: '' }] })
const resolvedMediaMap = reactive<Record<string, any>>({})

const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '需补充', value: 'needs_info' },
  { label: '待接收', value: 'pending' },
  { label: '进行中', value: 'processing' },
  { label: '已完成', value: 'done' },
  { label: '已撤回', value: 'withdrawn' }
]

const rules = {
  referenceType: [{ required: true, message: '请选择参考来源', trigger: 'change' }],
  referenceUrl: [{ validator: validateReference, trigger: 'blur' }],
  referenceFiles: [{ validator: validateReference, trigger: 'change' }],
  productName: [{ required: true, message: '请选择所需生成的品', trigger: 'change' }],
  requirement: [{ required: true, message: '请填写具体需求内容', trigger: 'blur' }]
}

const isAssistant = computed(() => {
  const value = layoutStore.getUserInfo.role
  const roles = Array.isArray(value) ? value : value ? [value] : []
  return roles.some((role: string) => role === ASSISTANT_ROLE || role === 'ai_material_assistant' || role.includes('素材助理'))
})

const isAdmin = computed(() => {
  const value = layoutStore.getUserInfo.role
  const roles = Array.isArray(value) ? value : value ? [value] : []
  return roles.some((role: string) => String(role).trim().toLowerCase() === 'admin')
})

const statCards = computed(() => {
  const source = (isAdmin.value || isAssistant.value) ? (stats.value.statusCounts || {}) : (stats.value.myStatusCounts || {})
  return [
    { label: '草稿', value: source.draft || 0 },
    { label: '需补充', value: source.needs_info || 0 },
    { label: '待接收', value: source.pending || 0 },
    { label: '进行中', value: source.processing || 0 },
    { label: '已完成', value: source.done || 0 },
    { label: '已撤回', value: source.withdrawn || 0 }
  ]
})

const videoReferencePreviewItems = computed(() => referencePreviewItems.value.filter(item => item.type === 'video'))
const screenshotReferencePreviewItems = computed(() => referencePreviewItems.value.filter(item => item.type === 'image'))
const selectedReferenceSourceOptions = computed(() => referenceSourceOptions.filter(item => hasReferenceType(item.value)))
const normalizedFormReferenceUrls = computed(() => hasReferenceType(REFERENCE_LINK) ? normalizeReferenceUrls(form.referenceUrl) : [])
const referenceMaterialCount = computed(() => normalizedFormReferenceUrls.value.length + videoUploadFiles.value.length + screenshotUploadFiles.value.length)
const completeResultPreviewItems = computed(() => completeDialog.results
  .map((item: any, sourceIndex: number) => {
    const url = String(item.resultUrl || '').trim()
    return url ? {
      url,
      previewUrl: resolvedMediaMap[url]?.previewUrl || url,
      downloadUrl: resolvedMediaMap[url]?.downloadUrl || url,
      remark: String(item.remark || '').trim(),
      sourceIndex,
      type: resolvedMediaMap[url]?.mediaType || inferReferenceMediaType(url) || 'link'
    } : null
  })
  .filter(Boolean))

function validateReference(_rule: any, _value: any, callback: any) {
  callback()
}

function statusText(status: string) {
  return statusOptions.find(item => item.value === status)?.label || status || '-'
}

function statusTagType(status: string) {
  const map: any = {
    draft: 'info',
    needs_info: 'warning',
    pending: '',
    processing: 'primary',
    done: 'success',
    withdrawn: 'warning'
  }
  return map[status] || ''
}

function getUploadRawFile(file: any) {
  return file?.raw || file
}

function canEditRequest(row: any) {
  return String(row?.requesterId ?? '') === String(layoutStore.getUserInfo.userId || layoutStore.getUserInfo.user_id || layoutStore.getUserInfo.id || '')
}

function canReinitiateRequest(row: any) {
  if (!row || row.status !== 'done' || isAssistant.value) return false
  return isAdmin.value || canEditRequest(row)
}

function getUploadFileName(file: any) {
  const raw = getUploadRawFile(file)
  return String(raw?.name || file?.name || '').toLowerCase()
}

function hasReferenceType(type: string) {
  return Array.isArray(form.referenceType) && form.referenceType.includes(type)
}

function isActiveReferenceType(type: string) {
  return activeReferenceType.value === type && hasReferenceType(type)
}

function normalizeReferenceTypes(value: any): string[] {
  const legacyMap: any = { 1: REFERENCE_LINK, 2: REFERENCE_VIDEO, 3: REFERENCE_SCREENSHOT, link: REFERENCE_LINK, video: REFERENCE_VIDEO, screenshot: REFERENCE_SCREENSHOT }
  let values = value
  if (typeof values === 'string') {
    try { values = JSON.parse(values) } catch { values = [values] }
  }
  if (!Array.isArray(values)) values = values ? [values] : []
  return values.map((item: any) => legacyMap[String(item).toLowerCase()] || String(item).toLowerCase()).filter((item: string) => [REFERENCE_LINK, REFERENCE_VIDEO, REFERENCE_SCREENSHOT].includes(item))
}

function normalizeReferenceUrls(value: any): string[] {
  let values = value
  if (typeof values === 'string') {
    try { values = JSON.parse(values) } catch { values = values.split(/\n+/) }
  }
  if (!Array.isArray(values)) values = values ? [values] : []
  return values.map((item: any) => String(item || '').trim()).filter(Boolean)
}

function isAllowedReferenceFile(file: any, referenceType: string) {
  const raw = getUploadRawFile(file)
  const name = getUploadFileName(file)
  const type = String(raw?.type || file?.type || '').toLowerCase()
  if (referenceType === REFERENCE_VIDEO) {
    return type === 'video/mp4' || name.endsWith('.mp4')
  }
  if (referenceType === REFERENCE_SCREENSHOT) {
    return ['image/jpeg', 'image/png'].includes(type) || /\.(jpe?g|png)$/.test(name)
  }
  return true
}

function inferReferenceMediaType(url: string, referenceType?: string) {
  const cleanUrl = String(url || '').split('?')[0].toLowerCase()
  if (referenceType === REFERENCE_VIDEO || /\.mp4$/.test(cleanUrl)) return 'video'
  if (referenceType === REFERENCE_SCREENSHOT || /\.(jpe?g|png)$/.test(cleanUrl)) return 'image'
  return ''
}

async function resolveOpeningMedia(url: string) {
  const normalizedUrl = String(url || '').trim()
  if (!normalizedUrl) return null
  if (resolvedMediaMap[normalizedUrl]?.previewUrl) return resolvedMediaMap[normalizedUrl]
  try {
    const response = await resolveOpeningRequestMedia(normalizedUrl)
    const media = response.data.data || {}
    resolvedMediaMap[normalizedUrl] = media
    return media
  } catch {
    resolvedMediaMap[normalizedUrl] = {
      originalUrl: normalizedUrl,
      previewUrl: normalizedUrl,
      downloadUrl: normalizedUrl,
      mediaType: inferReferenceMediaType(normalizedUrl) || 'link'
    }
    return resolvedMediaMap[normalizedUrl]
  }
}

async function resolveRowMedia(row: any) {
  const urls = [
    ...normalizeReferenceUrls(row?.referenceUrl),
    ...((row?.results || []).map((item: any) => item?.resultUrl).filter(Boolean))
  ]
  await Promise.all(urls.map(resolveOpeningMedia))
}

function mediaFileName(name: string, mediaType: string, blob: Blob) {
  const cleanName = String(name || '片头资料').replace(/[\\/:*?"<>|]+/g, '_')
  if (/\.[a-z0-9]{2,5}$/i.test(cleanName)) return cleanName
  const extension = mediaType === 'video' || blob.type.includes('video') ? '.mp4'
    : blob.type.includes('png') ? '.png'
      : '.jpg'
  return `${cleanName}${extension}`
}

async function downloadOpeningMedia(url: string, name: string, mediaType = '') {
  const media = await resolveOpeningMedia(url)
  const downloadUrl = media?.downloadUrl || url
  if (!downloadUrl) {
    ElMessage.warning('暂无可下载地址')
    return
  }
  try {
    const blob = downloadUrl.startsWith('blob:') || downloadUrl.startsWith('data:')
      ? await fetch(downloadUrl).then(response => response.blob())
      : (await downloadFileByProxy(downloadUrl)).data as Blob
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = mediaFileName(name, media?.mediaType || mediaType, blob)
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(objectUrl)
  } catch {
    ElMessage.error('下载失败，请稍后重试')
  }
}

function revokeLocalPreviewUrls() {
  referencePreviewItems.value.forEach(item => {
    if (item.local && item.url) URL.revokeObjectURL(item.url)
  })
  referencePreviewItems.value = []
}

function refreshReferencePreviews() {
  revokeLocalPreviewUrls()
  referencePreviewItems.value = [
    ...videoUploadFiles.value.map(item => ({ item, type: 'video' })),
    ...screenshotUploadFiles.value.map(item => ({ item, type: 'image' }))
  ]
    .map(({ item, type }: any, index: number) => {
      const raw = item.raw
      const url = raw ? URL.createObjectURL(raw) : item.url
      if (!url) return null
      return {
        key: `${item.uid || item.name || item.url || index}`,
        name: item.name || raw?.name || item.url || `参考文件${index + 1}`,
        url,
        local: Boolean(raw),
        size: item.size || raw?.size || 0,
        type
      }
    })
    .filter(Boolean)
}
function buildSearch() {
  const [createTimeStart = '', createTimeEnd = ''] = query.createTimeRange || []
  return {
    viewType: isAdmin.value ? 'all' : (isAssistant.value ? 'assistant' : 'mine'),
    status: query.status,
    keyword: query.keyword,
    createTimeStart,
    createTimeEnd: createTimeEnd ? createTimeEnd.replace(/:00:00$/, ':59:59') : ''
  }
}

async function loadList() {
  const res = await getOpeningRequestPage({
    page: page.value,
    pageSize: pageSize.value,
    search: buildSearch()
  })
  tableData.value = res.data.data.data || []
  total.value = res.data.data.total || 0
  await loadStats()
}

async function loadStats() {
  const res = await getOpeningRequestStats({})
  stats.value = res.data.data || {}
}

async function loadProducts() {
  const dictionaryRes = await getDictionaryPage({
    page: 1,
    pageSize: 1,
    search: { dictCode: OPENING_PRODUCT_DICT }
  })
  const dictionaries = dictionaryRes.data.data?.data || []
  const dictionary = dictionaries.find((item: any) => item.dictCode === OPENING_PRODUCT_DICT) || dictionaries[0]

  if (!dictionary?.id) {
    productOptions.value = []
    syncProductNameByCode()
    return
  }

  const entryRes = await getDictionaryEntryPage({
    page: 1,
    pageSize: 999,
    search: { dictionaryId: String(dictionary.id) }
  })
  productOptions.value = (entryRes.data.data?.data || [])
    .map((item: any) => {
      const value = item.keyCode || item.key_code || ''
      const label = item.valueName || item.value_name || value
      return value ? { label, value } : null
    })
    .filter(Boolean)
  syncProductNameByCode()
}

async function loadRecentSupplement() {
  const res = await getOpeningRequestRecentSupplement()
  recentSupplement.value = res.data.data || []
}

function resetQuery() {
  query.status = ''
  query.keyword = ''
  query.createTimeRange = []
  page.value = 1
  loadList()
}

function handlePageChange(nextPage: number) {
  page.value = nextPage
  loadList()
}

function handleSizeChange(nextSize: number) {
  pageSize.value = nextSize
  page.value = 1
  loadList()
}

function resetForm() {
  revokeLocalPreviewUrls()
  Object.assign(form, {
    id: '',
    referenceType: [REFERENCE_LINK],
    referenceUrl: [''],
    referenceFiles: [],
    productCode: '',
    productName: '',
    requirement: '',
    supplementNote: ''
  })
  videoUploadFiles.value = []
  screenshotUploadFiles.value = []
  activeReferenceType.value = REFERENCE_LINK
}

function openCreate() {
  resetForm()
  viewMode.value = 'form'
}

function backToList() {
  revokeLocalPreviewUrls()
  viewMode.value = 'list'
}

function selectReferencePanel(type: string) {
  if (!hasReferenceType(type)) form.referenceType.push(type)
  activeReferenceType.value = type
  handleReferenceTypeChange()
  requestFormRef.value?.validateField?.('referenceType')
}

function setReferenceTypeSelected(type: string, selected: any) {
  if (selected) {
    if (!hasReferenceType(type)) form.referenceType.push(type)
    activeReferenceType.value = type
  } else {
    form.referenceType = form.referenceType.filter((item: string) => item !== type)
    if (activeReferenceType.value === type) activeReferenceType.value = form.referenceType[0] || ''
  }
  handleReferenceTypeChange()
  requestFormRef.value?.validateField?.('referenceType')
}

function referenceTypeCount(type: string) {
  if (type === REFERENCE_LINK) return normalizedFormReferenceUrls.value.length
  if (type === REFERENCE_VIDEO) return videoUploadFiles.value.length
  if (type === REFERENCE_SCREENSHOT) return screenshotUploadFiles.value.length
  return 0
}

function formatFileSize(size: number) {
  if (!size) return '-'
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function handleReferenceTypeChange() {
  if (!hasReferenceType(REFERENCE_LINK)) form.referenceUrl = ['']
  if (!hasReferenceType(REFERENCE_VIDEO)) videoUploadFiles.value = []
  if (!hasReferenceType(REFERENCE_SCREENSHOT)) screenshotUploadFiles.value = []
  syncReferenceFiles()
  refreshReferencePreviews()
}

function addReferenceUrl() {
  form.referenceUrl.push('')
}

function removeReferenceUrl(index: number) {
  form.referenceUrl.splice(index, 1)
  if (!form.referenceUrl.length) form.referenceUrl.push('')
}

function syncReferenceFiles() {
  form.referenceFiles = [
    ...videoUploadFiles.value.map(item => ({ name: item.name, size: item.size || item.raw?.size || 0, url: item.url, type: REFERENCE_VIDEO })),
    ...screenshotUploadFiles.value.map(item => ({ name: item.name, size: item.size || item.raw?.size || 0, url: item.url, type: REFERENCE_SCREENSHOT }))
  ]
}

function handleVideoUploadChange(_file: any, fileList: any[]) {
  const validFiles = fileList.filter(item => isAllowedReferenceFile(item, REFERENCE_VIDEO))
  if (validFiles.length !== fileList.length) {
    ElMessage.warning('上传视频仅支持 MP4 文件')
  }
  videoUploadFiles.value = validFiles
  syncReferenceFiles()
  refreshReferencePreviews()
  requestFormRef.value?.validateField?.('referenceFiles')
}

function handleScreenshotUploadChange(_file: any, fileList: any[]) {
  const validFiles = fileList.filter(item => isAllowedReferenceFile(item, REFERENCE_SCREENSHOT))
  if (validFiles.length !== fileList.length) {
    ElMessage.warning('上传截图仅支持 JPG、PNG 文件')
  }
  screenshotUploadFiles.value = validFiles
  syncReferenceFiles()
  refreshReferencePreviews()
  requestFormRef.value?.validateField?.('referenceFiles')
}

function editRequest(row: any) {
  resetForm()
  const productCode = row.productCode || findProductByName(row.productName)?.value || ''
  const selectedReferenceTypes = normalizeReferenceTypes(row.referenceType)
  const normalizedReferenceTypes = selectedReferenceTypes.length ? selectedReferenceTypes : [REFERENCE_LINK]
  Object.assign(form, {
    id: row.id,
    referenceType: normalizedReferenceTypes,
    referenceUrl: normalizedReferenceTypes.includes(REFERENCE_LINK) && normalizeReferenceUrls(row.referenceUrl).length ? normalizeReferenceUrls(row.referenceUrl) : [''],
    referenceFiles: row.referenceFiles || [],
    productCode,
    productName: row.productName || '',
    requirement: row.requirement || '',
    supplementNote: row.supplementNote || ''
  })
  syncProductNameByCode()
  const existingFiles = (row.referenceFiles || []).map((item: any) => ({
    ...item,
    name: item.name || item.url,
    url: item.url,
    type: normalizeReferenceTypes([item.type])[0] || (/\.mp4(?:\?|$)/i.test(item.name || item.url || '') ? REFERENCE_VIDEO : REFERENCE_SCREENSHOT)
  }))
  videoUploadFiles.value = normalizedReferenceTypes.includes(REFERENCE_VIDEO) ? existingFiles.filter((item: any) => item.type === REFERENCE_VIDEO) : []
  screenshotUploadFiles.value = normalizedReferenceTypes.includes(REFERENCE_SCREENSHOT) ? existingFiles.filter((item: any) => item.type === REFERENCE_SCREENSHOT) : []
  activeReferenceType.value = normalizedReferenceTypes[0]
  syncReferenceFiles()
  refreshReferencePreviews()
  viewMode.value = 'form'
}

function findProductByName(name: string) {
  return productOptions.value.find(item => item.label === name)
}

function syncProductNameByCode() {
  const product = productOptions.value.find(item => item.value === form.productCode)
  if (product) {
    form.productName = product.label
  }
}

function handleProductChange(value: string) {
  form.productCode = value
  syncProductNameByCode()
  requestFormRef.value?.validateField?.('productName')
}

function payloadFromForm() {
  const product = productOptions.value.find(item => item.value === form.productCode)
  return {
    id: form.id || undefined,
    referenceType: form.referenceType,
    referenceUrl: normalizeReferenceUrls(form.referenceUrl),
    referenceFiles: form.referenceFiles,
    productCode: product?.value || form.productCode,
    productName: product?.label || form.productName,
    requirement: form.requirement
  }
}

function buildRequestPayload() {
  const payload = payloadFromForm()
  const rawFiles = [
    ...videoUploadFiles.value.map(item => item.raw).filter(Boolean),
    ...screenshotUploadFiles.value.map(item => item.raw).filter(Boolean)
  ]
  if (!rawFiles.length) {
    return payload
  }

  const formData = new FormData()
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    formData.append(key, key === 'referenceFiles' || key === 'referenceType' || key === 'referenceUrl' ? JSON.stringify(value) : String(value))
  })
  rawFiles.forEach((file: any) => {
    formData.append('files', file, file.name)
  })
  return formData
}

async function saveDraft() {
  await saveOpeningRequestDraft(buildRequestPayload())
  ElMessage.success('草稿已保存')
  revokeLocalPreviewUrls()
  videoUploadFiles.value = []
  screenshotUploadFiles.value = []
  viewMode.value = 'list'
  await loadList()
}

async function submitRequest() {
  await requestFormRef.value?.validate()
  if (!form.referenceType.length) {
    ElMessage.warning('请至少选择一种参考来源')
    return
  }
  if (hasReferenceType(REFERENCE_LINK) && !normalizeReferenceUrls(form.referenceUrl).length) {
    ElMessage.warning('请填写参考视频链接')
    return
  }
  if (hasReferenceType(REFERENCE_VIDEO) && !videoUploadFiles.value.length) {
    ElMessage.warning('请上传 MP4 参考视频')
    return
  }
  if (hasReferenceType(REFERENCE_SCREENSHOT) && !screenshotUploadFiles.value.length) {
    ElMessage.warning('请上传 JPG 或 PNG 参考截图')
    return
  }
  await submitOpeningRequest(buildRequestPayload())
  ElMessage.success('工单已提交')
  revokeLocalPreviewUrls()
  videoUploadFiles.value = []
  screenshotUploadFiles.value = []
  viewMode.value = 'list'
  await loadList()
}

function openDetail(row: any) {
  detailDialog.row = row
  detailDialog.visible = true
  void resolveRowMedia(row)
}

async function receive(row: any) {
  await receiveOpeningRequest(row.id)
  ElMessage.success('已接收工单')
  await loadList()
}

async function withdrawRequest(row: any) {
  try {
    await ElMessageBox.confirm('撤回后可重新编辑并提交，确认撤回该工单吗？', '撤回工单', {
      type: 'warning',
      confirmButtonText: '确认撤回',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await withdrawOpeningRequest(row.id)
  ElMessage.success('工单已撤回')
  await loadList()
}

async function reinitiateRequest(row: any) {
  try {
    await ElMessageBox.confirm(
      '将复制该工单的参考资料、所需生成的品和具体需求，并新建一张可修改的草稿。原工单和交付结果会保留，是否继续？',
      '重新发起工单',
      {
        type: 'warning',
        confirmButtonText: '重新发起',
        cancelButtonText: '取消'
      }
    )
  } catch {
    return
  }

  row._reinitiating = true
  try {
    const res = await reinitiateOpeningRequest(row.id)
    const draft = res.data.data
    if (!draft?.id) throw new Error('重新发起后未返回草稿数据')
    detailDialog.visible = false
    editRequest(draft)
    ElMessage.success('已重新发起草稿，可修改后提交')
    await loadStats()
  } finally {
    row._reinitiating = false
  }
}

async function openReturn(row: any) {
  returnDialog.row = row
  returnDialog.supplementNote = row.supplementNote || ''
  await loadRecentSupplement()
  returnDialog.visible = true
}

function appendSupplement(text: string) {
  if (!text) return
  returnDialog.supplementNote = returnDialog.supplementNote
    ? `${returnDialog.supplementNote}；${text}`
    : text
}

async function confirmReturn() {
  if (!returnDialog.supplementNote) {
    ElMessage.warning('请填写补充说明')
    return
  }
  await returnOpeningRequest(returnDialog.row.id, returnDialog.supplementNote)
  ElMessage.success('已退回需补充')
  returnDialog.visible = false
  await loadList()
}

function openComplete(row: any) {
  completeDialog.row = row
  completeDialog.results = row.results && row.results.length
    ? row.results.map((item: any) => ({ resultUrl: item.resultUrl, remark: item.remark || '' }))
    : [{ resultUrl: '', remark: '' }]
  completeDialog.visible = true
  void resolveRowMedia(row)
}

function addResult() {
  completeDialog.results.push({ resultUrl: '', remark: '' })
}

function removeResult(index: number) {
  completeDialog.results.splice(index, 1)
}

async function saveResults() {
  await saveOpeningRequestResults(completeDialog.row.id, completeDialog.results)
  ElMessage.success('结果已保存')
  await loadList()
}

async function confirmComplete() {
  if (!completeDialog.results.some((item: any) => item.resultUrl)) {
    ElMessage.warning('至少填写 1 条结果链接')
    return
  }
  await completeOpeningRequest(completeDialog.row.id, completeDialog.results)
  ElMessage.success('工单已完成')
  completeDialog.visible = false
  await loadList()
}

const RequestDetail = defineComponent({
  props: {
    row: { type: Object, required: true },
    compact: { type: Boolean, default: false },
    hideReferences: { type: Boolean, default: false },
    hideResults: { type: Boolean, default: false },
    statusText: { type: Function, required: true },
    statusTagType: { type: Function, required: true }
  },
  setup(props) {
    const previewCarouselRef = ref<any>()
    const activePreviewIndex = ref(0)
    const resultCarouselRef = ref<any>()
    const activeResultIndex = ref(0)
    const referenceFiles = () => ((props.row as any).referenceFiles || []).filter((item: any) => item && (item.name || item.url))
    const linkUrls = () => normalizeReferenceUrls((props.row as any).referenceUrl)
    const fileType = (file: any) => normalizeReferenceTypes([file.type])[0]
      || (/\.mp4(?:\?|$)/i.test(file.name || file.url || '') ? REFERENCE_VIDEO : REFERENCE_SCREENSHOT)

    const referenceGroups = computed(() => {
      const links = linkUrls().map((url, index) => ({
        kind: REFERENCE_LINK,
        url,
        name: url,
        meta: '链接资料 · 新窗口打开',
        localIndex: index
      }))
      const videos = referenceFiles()
        .filter((file: any) => fileType(file) === REFERENCE_VIDEO)
        .map((file: any, index: number) => ({
          kind: REFERENCE_VIDEO,
          url: file.url,
          name: file.name || file.url || `参考视频 ${index + 1}`,
          meta: `${formatFileSize(Number(file.size || 0))} · MP4`,
          localIndex: index
        }))
      const screenshots = referenceFiles()
        .filter((file: any) => fileType(file) === REFERENCE_SCREENSHOT)
        .map((file: any, index: number) => ({
          kind: REFERENCE_SCREENSHOT,
          url: file.url,
          name: file.name || file.url || `参考截图 ${index + 1}`,
          meta: '图片参考',
          localIndex: index
        }))
      let globalIndex = 0
      return [
        { kind: REFERENCE_LINK, title: '视频链接', unit: '条', items: links },
        { kind: REFERENCE_VIDEO, title: '上传视频', unit: '个', items: videos },
        { kind: REFERENCE_SCREENSHOT, title: '上传截图', unit: '张', items: screenshots }
      ]
        .filter(group => group.items.length)
        .map(group => ({
          ...group,
          items: group.items.map(item => ({ ...item, globalIndex: globalIndex++ }))
        }))
    })
    const allReferenceItems = computed(() => referenceGroups.value.flatMap(group => group.items))
    const referenceImageUrls = computed(() => allReferenceItems.value
      .filter(item => item.kind === REFERENCE_SCREENSHOT && item.url)
      .map(item => item.url))
    const resultItems = computed(() => ((props.row as any).results || [])
      .map((item: any, index: number) => {
        const url = String(item.resultUrl || item.result_url || '').trim()
        if (!url) return null
        const resolved = resolvedMediaMap[url] || {}
        return {
          url,
          previewUrl: resolved.previewUrl || url,
          downloadUrl: resolved.downloadUrl || url,
          mediaType: resolved.mediaType || inferReferenceMediaType(url) || 'link',
          name: `结果 ${index + 1}`,
          remark: String(item.remark || '').trim(),
          localIndex: index
        }
      })
      .filter(Boolean))
    const resultImageUrls = computed(() => resultItems.value
      .filter((item: any) => item.mediaType === 'image')
      .map((item: any) => item.previewUrl))

    const renderTextItem = (label: string, value: any, extraClass = '') =>
      h('div', { class: `detail-info-item ${extraClass}` }, [
        h('span', { class: 'detail-info-label' }, label),
        h('span', { class: 'detail-info-value' }, value || '-')
      ])

    const selectPreview = (index: number) => {
      activePreviewIndex.value = index
      previewCarouselRef.value?.setActiveItem?.(index)
    }

    const renderReferenceList = () => h('div', { class: 'detail-reference-groups' }, referenceGroups.value.map(group =>
      h('section', { key: group.kind, class: 'detail-reference-group' }, [
        h('header', {}, [
          h('strong', {}, group.title),
          h('span', {}, `${group.items.length} ${group.unit}`)
        ]),
        h('div', { class: 'detail-reference-items' }, group.items.map((item: any) =>
          h('div', { key: `${item.kind}-${item.globalIndex}-${item.url}`, class: 'detail-reference-item' }, [
            h('span', { class: 'detail-reference-index' }, String(item.localIndex + 1)),
            h('div', { class: 'detail-reference-copy' }, [
              h('strong', { title: item.name }, item.name),
              h('small', {}, item.meta)
            ]),
            h(ElButton, {
              type: 'primary',
              plain: true,
              onClick: () => selectPreview(item.globalIndex)
            }, { default: () => '预览' })
          ])
        ))
      ])
    ))

    const renderPreviewMedia = (item: any) => {
      const resolved = resolvedMediaMap[item.url] || {}
      const previewUrl = resolved.previewUrl || item.url
      const mediaType = resolved.mediaType || inferReferenceMediaType(item.url)
      if ((item.kind === REFERENCE_VIDEO || mediaType === 'video') && previewUrl) {
        return h('div', { class: 'detail-carousel-video' }, [
          h('video', { src: previewUrl, controls: true, controlsList: 'nodownload', class: 'detail-carousel-media' }),
          h(ElButton, {
            class: 'preview-download-button',
            circle: true,
            icon: Download,
            title: '下载视频',
            onClick: (event: Event) => {
              event.stopPropagation()
              void downloadOpeningMedia(item.url, item.name || `视频${item.localIndex + 1}`, 'video')
            }
          })
        ])
      }
      if ((item.kind === REFERENCE_SCREENSHOT || mediaType === 'image') && previewUrl) {
        const imageIndex = referenceImageUrls.value.indexOf(item.url)
        return h('div', { class: 'detail-carousel-image' }, [
          h(ElImage, {
            src: previewUrl,
            fit: 'contain',
            previewSrcList: referenceImageUrls.value.map(url => resolvedMediaMap[url]?.previewUrl || url),
            initialIndex: Math.max(0, imageIndex),
            previewTeleported: true,
            hideOnClickModal: true,
            alt: '参考截图预览'
          }),
          h('span', { class: 'image-zoom-hint', title: '放大预览' }, [h(FullScreen)]),
          h(ElButton, {
            class: 'preview-download-button',
            circle: true,
            icon: Download,
            title: '下载图片',
            onClick: (event: Event) => {
              event.stopPropagation()
              void downloadOpeningMedia(item.url, item.name || `截图${item.localIndex + 1}`, 'image')
            }
          })
        ])
      }
      return h('a', {
        class: 'detail-link-preview',
        href: item.url,
        target: '_blank',
        rel: 'noopener noreferrer'
      }, [h(Link), h('span', {}, '打开视频链接')])
    }

    const renderReferenceWorkbench = () => {
      const items = allReferenceItems.value
      if (!items.length) return h('div', { class: 'detail-reference-empty' }, '暂无参考资料')
      const activeItem = items[activePreviewIndex.value] || items[0]
      return h('div', { class: 'detail-reference-layout' }, [
        h('div', { class: 'detail-reference-library' }, [
          h('h4', {}, '参考资料'),
          renderReferenceList()
        ]),
        h('aside', { class: 'detail-current-preview' }, [
          h('header', {}, [
            h('strong', {}, '当前预览'),
            h('span', {}, `${activePreviewIndex.value + 1} / ${items.length}`)
          ]),
          h(ElCarousel, {
            ref: previewCarouselRef,
            height: '260px',
            autoplay: false,
            loop: items.length > 1,
            arrow: items.length > 1 ? 'hover' : 'never',
            indicatorPosition: 'none',
            onChange: (index: number) => { activePreviewIndex.value = index }
          }, {
            default: () => items.map((item: any) => h(ElCarouselItem, {
              key: `${item.kind}-${item.globalIndex}-${item.url}`
            }, {
              default: () => h('div', { class: 'detail-carousel-card' }, [
                renderPreviewMedia(item),
                h('footer', {}, [
                  h('span', {}, `${item.kind === REFERENCE_LINK ? '视频链接' : item.kind === REFERENCE_VIDEO ? '视频' : '截图'} ${item.localIndex + 1}`),
                  h('small', {}, `${item.globalIndex + 1} / ${items.length}`)
                ])
              ])
            }))
          }),
          h('p', { class: 'detail-current-label', title: activeItem?.name }, activeItem?.name || '-')
        ])
      ])
    }

    const renderCollapsibleReferences = () => {
      const workbench = renderReferenceWorkbench()
      if ((props.row as any).status !== 'done') return workbench
      return h('details', { class: 'detail-collapsible' }, [
        h('summary', {}, [
          h('span', {}, '参考资料'),
          h('small', {}, `${allReferenceItems.value.length} 条 · 点击展开`)
        ]),
        workbench
      ])
    }

    const renderResultMedia = (item: any) => {
      if (item.mediaType === 'video') {
        return h('div', { class: 'detail-carousel-video' }, [
          h('video', { src: item.previewUrl, controls: true, controlsList: 'nodownload', class: 'detail-carousel-media' }),
          h(ElButton, {
            class: 'preview-download-button',
            circle: true,
            icon: Download,
            title: '下载视频',
            onClick: (event: Event) => {
              event.stopPropagation()
              void downloadOpeningMedia(item.url, item.name, 'video')
            }
          })
        ])
      }
      if (item.mediaType === 'image') {
        const imageIndex = resultImageUrls.value.indexOf(item.previewUrl)
        return h('div', { class: 'detail-carousel-image' }, [
          h(ElImage, {
            src: item.previewUrl,
            fit: 'contain',
            previewSrcList: resultImageUrls.value,
            initialIndex: Math.max(0, imageIndex),
            previewTeleported: true,
            hideOnClickModal: true,
            alt: '生成结果图片预览'
          }),
          h('span', { class: 'image-zoom-hint', title: '放大预览' }, [h(FullScreen)]),
          h(ElButton, {
            class: 'preview-download-button',
            circle: true,
            icon: Download,
            title: '下载图片',
            onClick: (event: Event) => {
              event.stopPropagation()
              void downloadOpeningMedia(item.url, item.name, 'image')
            }
          })
        ])
      }
      return h('a', {
        class: 'detail-link-preview',
        href: item.url,
        target: '_blank',
        rel: 'noopener noreferrer'
      }, [h(Link), h('span', {}, '打开结果链接')])
    }

    const renderResultWorkbench = () => {
      const items = resultItems.value as any[]
      if (!items.length) return null
      const activeItem = items[activeResultIndex.value] || items[0]
      return h('div', { class: 'detail-reference-layout detail-result-workbench' }, [
        h('div', { class: 'detail-reference-library' }, [
          h('h4', {}, '生成结果'),
          h('section', { class: 'detail-reference-group' }, [
            h('header', {}, [h('strong', {}, '结果链接与备注'), h('span', {}, `${items.length} 条`)]),
            h('div', { class: 'detail-reference-items' }, items.map(item =>
              h('div', { key: `${item.url}-${item.localIndex}`, class: 'detail-reference-item' }, [
                h('span', { class: 'detail-reference-index' }, String(item.localIndex + 1)),
                h('div', { class: 'detail-reference-copy' }, [
                  h('strong', { title: item.url }, item.url),
                  h('small', { title: item.remark }, item.remark || '暂无备注')
                ]),
                h(ElButton, {
                  type: 'primary',
                  plain: true,
                  onClick: () => {
                    activeResultIndex.value = item.localIndex
                    resultCarouselRef.value?.setActiveItem?.(item.localIndex)
                  }
                }, { default: () => '预览' })
              ])
            ))
          ])
        ]),
        h('aside', { class: 'detail-current-preview' }, [
          h('header', {}, [h('strong', {}, '结果预览'), h('span', {}, `${activeResultIndex.value + 1} / ${items.length}`)]),
          h(ElCarousel, {
            ref: resultCarouselRef,
            height: '260px',
            autoplay: false,
            loop: items.length > 1,
            arrow: items.length > 1 ? 'hover' : 'never',
            indicatorPosition: 'none',
            onChange: (index: number) => { activeResultIndex.value = index }
          }, {
            default: () => items.map(item => h(ElCarouselItem, { key: `${item.url}-${item.localIndex}` }, {
              default: () => h('div', { class: 'detail-carousel-card' }, [
                renderResultMedia(item),
                h('footer', {}, [h('span', {}, item.name), h('small', {}, `${item.localIndex + 1} / ${items.length}`)])
              ])
            }))
          }),
          h('p', { class: 'detail-current-label', title: activeItem?.remark || activeItem?.url }, activeItem?.remark || activeItem?.url || '-')
        ])
      ])
    }

    return () => h('div', { class: props.compact ? 'request-detail compact' : 'request-detail' }, [
      h('div', { class: 'detail-summary' }, [
        h('div', { class: 'detail-summary-main' }, [
          h('span', { class: 'detail-summary-label' }, '工单号'),
          h('strong', {}, (props.row as any).requestNo || '-')
        ]),
        h('span', { class: `status-text status-${(props.row as any).status}` }, props.statusText((props.row as any).status))
      ]),
      h('div', { class: 'detail-grid' }, [
        renderTextItem('品', (props.row as any).productName, 'product-name'),
        renderTextItem('需求人', (props.row as any).requesterName),
        renderTextItem('接收人', (props.row as any).assigneeName),
        renderTextItem('创建时间', (props.row as any).createTime)
      ]),
      props.hideReferences ? null : renderCollapsibleReferences(),
      h('div', { class: 'detail-section' }, [
        h('div', { class: 'detail-section-head' }, [h('span', {}, '具体需求')]),
        h('p', { class: 'requirement-box' }, (props.row as any).requirement || '-')
      ]),
      (props.row as any).supplementNote ? h('div', { class: 'detail-section warning-section' }, [
        h('div', { class: 'detail-section-head' }, [h('span', {}, '补充说明')]),
        h('p', { class: 'requirement-box' }, (props.row as any).supplementNote)
      ]) : null,
      props.hideResults ? null : renderResultWorkbench()
    ])
  }
})

onMounted(async () => {
  await Promise.all([loadProducts(), loadList()])
})

onBeforeUnmount(() => {
  revokeLocalPreviewUrls()
})
</script>

<style scoped>
.opening-request-page {
  padding: 24px;
  background: #f3f6fa;
  min-height: 100%;
}

.page-head,
.card-head,
.toolbar,
.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-head {
  margin-bottom: 18px;
}

.page-head h1 {
  margin: 0;
  color: #10213a;
  font-size: 28px;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(110px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.stat-card {
  text-align: center;
}

.stat-label {
  color: #667892;
  font-size: 14px;
}

.stat-value {
  margin-top: 8px;
  color: #10213a;
  font-size: 28px;
  font-weight: 700;
}

.toolbar {
  margin-bottom: 14px;
}

.request-table {
  width: 100%;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.form-card {
  width: 100%;
}

.product-radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.product-radio-group :deep(.el-radio-button__inner) {
  border-left: 1px solid var(--el-border-color-base);
  border-radius: 4px;
}

.mb-16 {
  margin-bottom: 16px;
}

.reference-source-section {
  margin-bottom: 24px;
}

.reference-source-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  color: #17365d;
  font-size: 14px;
}

.reference-source-head em {
  color: #f56c6c;
  font-style: normal;
}

.reference-source-head strong {
  font-weight: 600;
}

.reference-source-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.reference-source-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-height: 108px;
  padding: 16px;
  border: 1px solid #d8e3ef;
  border-radius: 7px;
  background: #fff;
  cursor: pointer;
  transition: border-color .18s ease, background-color .18s ease, box-shadow .18s ease;
}

.reference-source-card:hover,
.reference-source-card.selected {
  border-color: #409eff;
  background: #f2f7ff;
}

.reference-source-card.active {
  box-shadow: 0 0 0 1px #409eff inset;
}

.reference-source-card :deep(.el-checkbox) {
  height: 22px;
  margin-right: 0;
}

.reference-source-card strong {
  display: block;
  margin-bottom: 5px;
  color: #183153;
  font-size: 15px;
}

.reference-source-card p {
  margin: 0;
  color: #71839b;
  font-size: 13px;
  line-height: 1.55;
}

.reference-workbench {
  overflow: hidden;
  margin-top: 18px;
  border: 1px solid #d8e3ef;
  border-radius: 7px;
  background: #fbfdff;
}

.reference-tabs {
  display: flex;
  gap: 8px;
  height: 49px;
  padding: 0 16px;
  border-bottom: 1px solid #d8e3ef;
  background: #f8fbff;
}

.reference-tabs button {
  position: relative;
  padding: 0 16px;
  color: #536b88;
  border: 0;
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.reference-tabs button.active {
  color: #1677ff;
  font-weight: 600;
}

.reference-tabs button.active::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  background: #409eff;
  content: '';
}

.reference-workbench-body {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(320px, .8fr);
  min-height: 270px;
}

.reference-editor-pane {
  padding: 14px 18px;
}

.reference-preview-pane {
  padding: 14px 18px;
  border-left: 1px solid #d8e3ef;
}

.reference-preview-pane h4 {
  margin: 0 0 12px;
  color: #17365d;
  font-size: 14px;
}

.reference-preview-scroll {
  height: 178px;
  overflow: hidden;
}

.reference-drag-upload,
.reference-drag-upload :deep(.el-upload),
.reference-drag-upload :deep(.el-upload-dragger) {
  width: 100%;
}

.reference-drag-upload :deep(.el-upload-dragger) {
  height: 112px;
  padding: 14px 16px;
  border-color: #90c2ff;
  background: #f7fbff;
}

.reference-drag-upload :deep(.el-upload-list) {
  max-height: 92px;
  overflow-y: auto;
  padding-right: 6px;
  scrollbar-color: #c3d1e1 transparent;
  scrollbar-width: thin;
}

.reference-drag-upload :deep(.el-upload-list::-webkit-scrollbar) {
  width: 6px;
}

.reference-drag-upload :deep(.el-upload-list::-webkit-scrollbar-thumb) {
  border-radius: 6px;
  background: #c3d1e1;
}

.upload-icon {
  color: #409eff;
  font-size: 22px;
}

.upload-main-text {
  margin-top: 4px;
  color: #1767c5;
  font-size: 16px;
  font-weight: 600;
}

.upload-sub-text {
  margin-top: 3px;
  color: #71839b;
  font-size: 13px;
}

.material-preview-card {
  position: relative;
  overflow: hidden;
  height: 100%;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #fff;
}

.material-preview-card video,
.material-preview-card img,
.material-preview-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: calc(100% - 29px);
  object-fit: contain;
  object-position: center;
  color: #496885;
  background: #edf6fa;
}

.material-preview-placeholder {
  flex-direction: column;
  gap: 8px;
}

.material-preview-placeholder .el-icon {
  font-size: 26px;
}

.material-preview-card.screenshot img {
  background: #fff4ec;
}

.material-preview-card > .el-image {
  display: block;
  width: 100%;
  height: calc(100% - 29px);
  background: #fff4ec;
  cursor: zoom-in;
}

.material-preview-card > .el-image :deep(.el-image__inner) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.image-zoom-hint {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: #fff;
  border-radius: 4px;
  background: rgba(15, 23, 42, .62);
  pointer-events: none;
}

.preview-download-button {
  position: absolute;
  top: 8px;
  right: 44px;
  z-index: 3;
  width: 28px;
  height: 28px;
  min-height: 28px;
  color: #fff;
  border: 0;
  background: rgba(15, 23, 42, .62);
}

.preview-download-button:hover {
  color: #fff;
  background: rgba(22, 119, 255, .88);
}

.preview-download-button.video-only-download {
  right: 8px;
}

.material-preview-card footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  height: 29px;
  padding: 5px 10px;
  color: #425f7f;
  font-size: 12px;
}

.reference-preview-scroll :deep(.el-carousel__arrow) {
  width: 30px;
  height: 30px;
  background: rgba(19, 44, 75, .58);
}

.material-preview-card footer span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.material-preview-card footer small {
  flex: none;
  color: #71839b;
}

.preview-empty {
  padding: 28px 18px;
  color: #8a98aa;
  text-align: center;
  border: 1px dashed #cbd8e6;
  border-radius: 6px;
  background: #fff;
}

.reference-input-panel {
  width: 100%;
}

.reference-link-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.reference-link-row > .el-input {
  flex: 1;
  width: auto;
}

.reference-add-button {
  margin-top: 2px;
}

.upload-tip {
  margin-top: 6px;
  color: #8a98aa;
  font-size: 12px;
  line-height: 1.4;
}

.reference-preview-list,
.reference-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.reference-preview-card {
  overflow: hidden;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #0f172a;
}

.reference-preview-media {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: contain;
  background: #0f172a;
}

.reference-preview-name {
  display: block;
  padding: 8px 10px;
  color: #dbe6f4;
  font-size: 12px;
  line-height: 1.4;
  word-break: break-all;
}

.reference-preview-empty {
  padding: 18px;
  color: #8a98aa;
  border: 1px dashed #cfd8e3;
  border-radius: 6px;
  background: #f8fafc;
}

.dialog-form {
  margin-top: 14px;
}

.recent-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
  max-height: 140px;
  overflow: auto;
  padding: 10px;
  margin-bottom: 10px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background: #fbfdff;
}

.result-head {
  margin: 16px 0 12px;
  color: #10213a;
  font-weight: 700;
}

.result-list {
  display: grid;
  gap: 12px;
  max-height: 320px;
  overflow: auto;
  padding-right: 4px;
}

.result-card :deep(.el-card__header) {
  padding: 10px 14px;
}

.request-detail {
  color: #24364e;
}

.result-workbench {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, .65fr);
  gap: 16px;
  align-items: start;
}

.result-preview-pane {
  overflow: hidden;
  padding: 12px;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #f8fbff;
}

.result-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: #17365d;
}

.result-preview-head span {
  color: #71839b;
  font-size: 12px;
}

.result-preview-empty {
  display: grid;
  height: 180px;
  place-items: center;
  color: #8a98aa;
  border: 1px dashed #cbd8e6;
  border-radius: 6px;
  background: #fff;
}

.result-preview-card {
  position: relative;
  overflow: hidden;
  height: 100%;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #fff;
}

.result-preview-card video,
.result-preview-card > .el-image,
.result-link-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: calc(100% - 31px);
  object-fit: contain;
  background: #edf6fa;
}

.result-preview-card > .el-image {
  cursor: zoom-in;
}

.result-preview-card > .el-image :deep(.el-image__inner) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.result-link-preview {
  flex-direction: column;
  gap: 8px;
  color: #1677ff;
  text-decoration: none;
}

.result-link-preview .el-icon {
  font-size: 28px;
}

.result-preview-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 31px;
  padding: 6px 10px;
  color: #425f7f;
  font-size: 12px;
}

.result-preview-card footer small {
  overflow: hidden;
  color: #71839b;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.request-detail.compact {
  padding-bottom: 8px;
  border-bottom: 1px solid #ebeef5;
}

.opening-detail-dialog :deep(.el-dialog__body) {
  padding-top: 14px;
}

.detail-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  margin-bottom: 14px;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #f8fbff;
}

.detail-summary-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.detail-summary-main strong {
  color: #10213a;
  font-size: 18px;
  word-break: break-all;
}

.detail-summary-label {
  flex: none;
  color: #718198;
  font-size: 13px;
}

.status-text {
  flex: none;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.status-draft {
  color: #606266;
  background: #f4f4f5;
}

.status-needs_info {
  color: #b86e00;
  background: #fff3e0;
}

.status-pending {
  color: #8a5a00;
  background: #fff7d6;
}

.status-processing {
  color: #1677ff;
  background: #ecf5ff;
}

.status-done {
  color: #20845f;
  background: #e9f7ef;
}

.status-withdrawn {
  color: #b86e00;
  background: #fff3e0;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.detail-info-item {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fff;
}

.detail-info-label,
.detail-section-head em {
  display: block;
  color: #718198;
  font-size: 12px;
  font-style: normal;
}

.detail-info-value {
  display: block;
  margin-top: 5px;
  color: #10213a;
  line-height: 1.4;
  word-break: break-all;
}

.product-name .detail-info-value {
  display: inline-block;
  padding: 2px 8px;
  color: #1668dc;
  border: 1px solid #b8d7ff;
  border-radius: 4px;
  background: #f0f7ff;
}

.detail-section,
.detail-block {
  margin-top: 12px;
}

.detail-section {
  padding: 12px;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #fff;
}

.warning-section {
  border-color: #f3d19e;
  background: #fffaf2;
}

.detail-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #10213a;
  font-weight: 700;
}

.reference-box,
.requirement-box {
  margin: 0;
  padding: 10px 12px;
  border-radius: 4px;
  background: #f8fafc;
  line-height: 1.7;
}

.reference-link,
.detail-result-item a {
  display: block;
  color: #1668dc;
  line-height: 1.6;
  word-break: break-all;
  text-decoration: none;
}

.reference-link:hover,
.detail-result-item a:hover {
  text-decoration: underline;
}

.reference-empty {
  color: #909399;
}

.reference-file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reference-file {
  max-width: 100%;
  padding: 4px 8px;
  color: #24364e;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background: #fff;
  word-break: break-all;
}

.requirement-box {
  color: #24364e;
  white-space: pre-wrap;
  word-break: break-word;
}

.detail-block label {
  display: block;
  color: #718198;
  font-weight: 700;
  margin-bottom: 6px;
}

.detail-results {
  display: grid;
  gap: 10px;
}

.detail-result-item {
  padding: 10px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fbfdff;
}

.detail-result-item strong {
  display: block;
  margin-bottom: 6px;
  color: #10213a;
}

.detail-result-item small {
  display: block;
  margin-top: 6px;
  color: #667892;
  line-height: 1.5;
}

@media (max-width: 768px) {
  .reference-source-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }

  .reference-source-cards,
  .reference-workbench-body,
  .result-workbench {
    grid-template-columns: 1fr;
  }

  .reference-tabs {
    overflow-x: auto;
  }

  .reference-tabs button {
    flex: none;
  }

  .reference-preview-pane {
    border-top: 1px solid #d8e3ef;
    border-left: 0;
  }

  .reference-preview-scroll {
    height: 178px;
  }

  .detail-summary,
  .detail-section-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
<style>
.opening-detail-dialog {
  max-width: calc(100vw - 32px);
}

.opening-detail-dialog .el-dialog__body {
  padding-top: 14px;
}

.opening-detail-dialog .request-detail {
  color: #24364e;
}

.opening-detail-dialog .detail-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  margin-bottom: 14px;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #f8fbff;
}

.opening-detail-dialog .detail-summary-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.opening-detail-dialog .detail-summary-main strong {
  color: #10213a;
  font-size: 18px;
  word-break: break-all;
}

.opening-detail-dialog .detail-summary-label {
  flex: none;
  color: #718198;
  font-size: 13px;
}

.opening-detail-dialog .status-text {
  flex: none;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.opening-detail-dialog .detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.opening-detail-dialog .detail-info-item {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fff;
}

.opening-detail-dialog .detail-info-label,
.opening-detail-dialog .detail-section-head em {
  display: block;
  color: #718198;
  font-size: 12px;
  font-style: normal;
}

.opening-detail-dialog .detail-info-value {
  display: block;
  margin-top: 5px;
  color: #10213a;
  line-height: 1.4;
  word-break: break-all;
}

.opening-detail-dialog .product-name .detail-info-value {
  display: inline-block;
  padding: 2px 8px;
  color: #1668dc;
  border: 1px solid #b8d7ff;
  border-radius: 4px;
  background: #f0f7ff;
}

.opening-detail-dialog .detail-reference-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
  gap: 20px;
  align-items: start;
  margin-top: 14px;
}

.opening-detail-dialog .detail-collapsible {
  overflow: hidden;
  margin-top: 14px;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #f8fbff;
}

.opening-detail-dialog .detail-collapsible > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  color: #17365d;
  cursor: pointer;
  font-weight: 700;
  list-style-position: inside;
}

.opening-detail-dialog .detail-collapsible > summary small {
  color: #71839b;
  font-weight: 400;
}

.opening-detail-dialog .detail-collapsible > .detail-reference-layout {
  padding: 0 12px 12px;
  margin-top: 0;
}

.opening-detail-dialog .detail-result-workbench {
  margin-top: 14px;
}

.opening-detail-dialog .detail-reference-library,
.opening-detail-dialog .detail-current-preview {
  min-width: 0;
  padding: 14px;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #fff;
}

.opening-detail-dialog .detail-reference-library > h4 {
  margin: 0 0 12px;
  color: #10213a;
  font-size: 15px;
}

.opening-detail-dialog .detail-reference-groups {
  display: grid;
  gap: 12px;
  max-height: 430px;
  overflow-y: auto;
  padding-right: 5px;
  scrollbar-color: #c3d1e1 transparent;
  scrollbar-width: thin;
}

.opening-detail-dialog .detail-reference-group {
  overflow: hidden;
  border: 1px solid #d8e3ef;
  border-radius: 6px;
  background: #fff;
}

.opening-detail-dialog .detail-reference-group > header,
.opening-detail-dialog .detail-current-preview > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  color: #17365d;
  background: #f7faff;
}

.opening-detail-dialog .detail-reference-group > header span,
.opening-detail-dialog .detail-current-preview > header span {
  color: #647a96;
  font-size: 12px;
}

.opening-detail-dialog .detail-reference-items {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
}

.opening-detail-dialog .detail-reference-item {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 9px 10px;
  border: 1px solid #e5ebf3;
  border-radius: 5px;
  background: #fbfdff;
}

.opening-detail-dialog .detail-reference-index {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  color: #1677ff;
  border-radius: 50%;
  background: #edf5ff;
  font-weight: 700;
}

.opening-detail-dialog .detail-reference-copy {
  min-width: 0;
}

.opening-detail-dialog .detail-reference-copy strong,
.opening-detail-dialog .detail-reference-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.opening-detail-dialog .detail-reference-copy strong {
  color: #17365d;
}

.opening-detail-dialog .detail-reference-copy small {
  margin-top: 3px;
  color: #71839b;
}

.opening-detail-dialog .detail-current-preview {
  position: sticky;
  top: 0;
  padding: 0;
  overflow: hidden;
}

.opening-detail-dialog .detail-carousel-card {
  position: relative;
  overflow: hidden;
  height: 100%;
  background: #edf6fa;
}

.opening-detail-dialog .detail-carousel-media,
.opening-detail-dialog .detail-carousel-video,
.opening-detail-dialog .detail-carousel-image,
.opening-detail-dialog .detail-link-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: calc(100% - 33px);
  object-fit: contain;
}

.opening-detail-dialog .detail-carousel-media {
  background: #0f172a;
}

.opening-detail-dialog .detail-carousel-video {
  position: relative;
  background: #0f172a;
}

.opening-detail-dialog .detail-carousel-video .detail-carousel-media {
  height: 100%;
}

.opening-detail-dialog .detail-carousel-image {
  position: relative;
  background: #fff4ec;
}

.opening-detail-dialog .detail-carousel-image .el-image,
.opening-detail-dialog .detail-carousel-image .el-image__inner {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.opening-detail-dialog .detail-carousel-image .el-image {
  cursor: zoom-in;
}

.opening-detail-dialog .detail-carousel-image .image-zoom-hint {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: #fff;
  border-radius: 4px;
  background: rgba(15, 23, 42, .62);
  pointer-events: none;
}

.opening-detail-dialog .detail-carousel-image .preview-download-button,
.opening-detail-dialog .detail-carousel-video .preview-download-button {
  position: absolute;
  top: 8px;
  right: 44px;
  z-index: 3;
  width: 28px;
  height: 28px;
  min-height: 28px;
  color: #fff;
  border: 0;
  background: rgba(15, 23, 42, .62);
}

.opening-detail-dialog .detail-carousel-image .preview-download-button:hover,
.opening-detail-dialog .detail-carousel-video .preview-download-button:hover {
  color: #fff;
  background: rgba(22, 119, 255, .88);
}

.opening-detail-dialog .detail-link-preview {
  flex-direction: column;
  gap: 10px;
  color: #1677ff;
  text-decoration: none;
}

.opening-detail-dialog .detail-link-preview svg {
  width: 30px;
  height: 30px;
}

.opening-detail-dialog .detail-carousel-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 33px;
  padding: 7px 10px;
  color: #425f7f;
  background: #fff;
  font-size: 12px;
}

.opening-detail-dialog .detail-carousel-card footer small {
  color: #71839b;
}

.opening-detail-dialog .detail-current-label {
  overflow: hidden;
  padding: 9px 12px;
  margin: 0;
  color: #536b88;
  border-top: 1px solid #e5ebf3;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.opening-detail-dialog .detail-reference-empty {
  padding: 24px;
  margin-top: 14px;
  color: #909399;
  text-align: center;
  border: 1px dashed #cfd8e3;
  border-radius: 6px;
}

.opening-detail-dialog .detail-section,
.opening-detail-dialog .detail-block {
  margin-top: 12px;
}

.opening-detail-dialog .detail-section {
  padding: 12px;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #fff;
}

.opening-detail-dialog .warning-section {
  border-color: #f3d19e;
  background: #fffaf2;
}

.opening-detail-dialog .detail-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #10213a;
  font-weight: 700;
}

.opening-detail-dialog .reference-box,
.opening-detail-dialog .requirement-box {
  margin: 0;
  padding: 10px 12px;
  border-radius: 4px;
  background: #f8fafc;
  line-height: 1.7;
}

.opening-detail-dialog .reference-link,
.opening-detail-dialog .detail-result-item a {
  display: block;
  color: #1668dc;
  line-height: 1.6;
  word-break: break-all;
  text-decoration: none;
}

.opening-detail-dialog .reference-link:hover,
.opening-detail-dialog .detail-result-item a:hover {
  text-decoration: underline;
}

.opening-detail-dialog .reference-empty {
  color: #909399;
}

.opening-detail-dialog .reference-file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.opening-detail-dialog .reference-file {
  max-width: 100%;
  padding: 4px 8px;
  color: #24364e;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background: #fff;
  word-break: break-all;
}

.opening-detail-dialog .reference-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.opening-detail-dialog .reference-preview-card {
  overflow: hidden;
  border: 1px solid #e4eaf2;
  border-radius: 6px;
  background: #0f172a;
}

.opening-detail-dialog .reference-preview-media {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: contain;
  background: #0f172a;
}

.opening-detail-dialog .requirement-box {
  color: #24364e;
  white-space: pre-wrap;
  word-break: break-word;
}

.opening-detail-dialog .detail-block label {
  display: block;
  color: #718198;
  font-weight: 700;
  margin-bottom: 6px;
}

.opening-detail-dialog .detail-results {
  display: grid;
  gap: 10px;
}

.opening-detail-dialog .detail-result-item {
  padding: 10px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  background: #fbfdff;
}

.opening-detail-dialog .detail-result-item strong {
  display: block;
  margin-bottom: 6px;
  color: #10213a;
}

.opening-detail-dialog .detail-result-item small {
  display: block;
  margin-top: 6px;
  color: #667892;
  line-height: 1.5;
}

@media (max-width: 768px) {
  .opening-detail-dialog .detail-summary,
  .opening-detail-dialog .detail-section-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .opening-detail-dialog .detail-grid,
  .opening-detail-dialog .detail-reference-layout {
    grid-template-columns: 1fr;
  }

  .opening-detail-dialog .detail-current-preview {
    position: static;
  }
}

.opening-action-dialog .request-detail.compact {
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid #ebeef5;
}

.opening-action-dialog .dialog-form {
  margin-top: 0;
}

.opening-action-dialog .dialog-form .el-form-item {
  margin-bottom: 0;
}

.opening-action-dialog .recent-tags {
  border-color: #e4eaf2;
  background: #f8fafc;
}

.opening-action-dialog .result-head {
  padding-top: 2px;
  margin: 0 0 12px;
}

.opening-action-dialog .result-list {
  max-height: 360px;
}

.opening-complete-dialog .request-detail.compact {
  padding-bottom: 10px;
  margin-bottom: 10px;
}

.opening-complete-dialog .detail-summary {
  padding: 9px 12px;
  margin-bottom: 8px;
}

.opening-complete-dialog .detail-summary-main strong {
  font-size: 16px;
}

.opening-complete-dialog .detail-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.opening-complete-dialog .detail-info-item {
  padding: 7px 9px;
}

.opening-complete-dialog .detail-info-value {
  margin-top: 3px;
}

.opening-complete-dialog .detail-section {
  padding: 8px 10px;
  margin-top: 8px;
}

.opening-complete-dialog .detail-section-head {
  margin-bottom: 5px;
}

.opening-complete-dialog .requirement-box {
  max-height: 66px;
  overflow-y: auto;
  padding: 6px 9px;
  line-height: 1.5;
}

.opening-complete-dialog .result-head {
  margin-bottom: 8px;
}

.opening-complete-dialog .result-list {
  max-height: 300px;
}

.opening-complete-dialog .result-card .el-card__header {
  padding: 7px 11px;
}

.opening-complete-dialog .result-card .el-card__body {
  padding: 10px 12px 2px;
}

.opening-complete-dialog .result-card .el-form-item {
  margin-bottom: 10px;
}

.requirement-cell-text {
  width: 100%;
  overflow: hidden;
  color: #606266;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.opening-requirement-tooltip {
  max-width: 520px;
  white-space: pre-wrap;
  word-break: break-word;
}

.opening-hour-range-picker .el-time-spinner__wrapper:nth-child(2) {
  display: none;
}

.opening-hour-range-picker .el-time-spinner__wrapper:first-child {
  width: 100%;
}

.opening-hour-range-picker .el-date-range-picker__time-picker-wrap:nth-child(2) {
  position: relative;
}

.opening-hour-range-picker .el-date-range-picker__time-picker-wrap:nth-child(2)::after {
  position: absolute;
  top: 50%;
  right: 11px;
  z-index: 2;
  color: #606266;
  font-size: 12px;
  line-height: 1;
  content: '时';
  pointer-events: none;
  transform: translateY(-50%);
}

.opening-hour-range-picker .el-date-range-picker__time-picker-wrap:nth-child(2) .el-input__inner {
  padding-right: 27px;
}

.reinitiate-button {
  --el-button-text-color: #fff;
  --el-button-bg-color: rgb(133, 206, 97);
  --el-button-border-color: rgb(133, 206, 97);
  --el-button-hover-text-color: #fff;
  --el-button-hover-bg-color: rgb(111, 190, 72);
  --el-button-hover-border-color: rgb(111, 190, 72);
  --el-button-active-bg-color: rgb(91, 168, 56);
  --el-button-active-border-color: rgb(91, 168, 56);
  color: #fff !important;
  background-color: rgb(133, 206, 97) !important;
  border-color: rgb(133, 206, 97) !important;
}

.reinitiate-button:hover,
.reinitiate-button:focus {
  color: #fff !important;
  background-color: rgb(111, 190, 72) !important;
  border-color: rgb(111, 190, 72) !important;
}

.reinitiate-button:active {
  color: #fff !important;
  background-color: rgb(91, 168, 56) !important;
  border-color: rgb(91, 168, 56) !important;
}

@media (max-width: 900px) {
  .opening-complete-dialog .detail-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
