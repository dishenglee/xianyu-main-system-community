import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Save, Plus, Trash2, Send } from 'lucide-react'
import { createExternalInfoContact, deleteExternalInfoContact, getExternalInfoContacts, getExternalInfoLogs, getExternalInfoRules, saveExternalInfoRule, sendExternalInfoContact, updateExternalInfoContact } from '../../api'
import { HubTabs, HUB_PRESETS } from '../../components/HubTabs'
import { TopBar } from '../../components/TopBar'
import { useDevice } from '../../hooks/useDevice'
import { useAccounts } from '../../hooks/useAccounts'
import { useSafeNotify } from '../../components/Notify'
import { filterBusinessAccounts } from '../../utils/accountAccess'

export default function ExternalInfoPage() {
  const { accounts, loading, loadAccounts } = useAccounts()
  const active = useMemo(() => filterBusinessAccounts(accounts), [accounts])
  const [uid, setUid] = useState('')
  const [itemId, setItemId] = useState('')
  const [contactId, setContactId] = useState('')
  const [messageText, setMessageText] = useState('')
  const [enabled, setEnabled] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rules, setRules] = useState<any[]>([])
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  const [contacts, setContacts] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [contactType, setContactType] = useState(1)
  const [contactValue, setContactValue] = useState('')
  const [remark, setRemark] = useState('')
  const [contactBusy, setContactBusy] = useState(false)
  const context = { sessionId: params.get('sessionId') || '', receiverId: params.get('receiverId') || '', itemId: params.get('itemId') || itemId }
  const { isMobile, isTablet } = useDevice()
  const notify = useSafeNotify()
  const compact = isMobile || isTablet

  useEffect(() => { void loadAccounts({ force: true }) }, [])
  useEffect(() => { if (params.get('uid')) setUid(params.get('uid')!); else if (!uid && active.length) setUid(active[0].uid) }, [active, uid, params])
  useEffect(() => {
    if (!uid) return
    getExternalInfoRules(uid).then((result) => setRules(result.rules || [])).catch((e) => setError(e?.message || '读取规则失败'))
  }, [uid])
  useEffect(() => { if (context.sessionId && context.receiverId && context.itemId && uid) void refreshContacts() }, [uid, context.sessionId, context.receiverId, context.itemId])
  useEffect(() => { if (uid) getExternalInfoLogs(uid).then((r) => setLogs(r.logs || [])).catch(() => {}) }, [uid, rules])

  async function refreshContacts() {
    try { const result = await getExternalInfoContacts(uid, context); setContacts(result.contacts || []) }
    catch (e: any) { setError(e?.message || '读取闲鱼联系方式失败') }
  }

  async function addContact() {
    if (!context.sessionId || !context.receiverId || !context.itemId) return notify('请从具体商品会话打开联系方式管理', 'error')
    setContactBusy(true)
    try { const r = await createExternalInfoContact(uid, { context, contactType, contactValue, remark }); if (!String(r.ret || '').startsWith('SUCCESS')) throw new Error(r.ret || '添加失败'); setContactValue(''); setRemark(''); await refreshContacts(); notify('联系方式已提交到闲鱼', 'success') }
    catch (e: any) { notify(e?.message || '添加失败', 'error') } finally { setContactBusy(false) }
  }

  async function sendContact(contact: any) {
    setContactBusy(true)
    try { const r = await sendExternalInfoContact(uid, { context, contactId: contact.contactId }); notify(r.ret || '已返回发送结果', String(r.ret || '').startsWith('SUCCESS') ? 'success' : 'error') }
    catch (e: any) { notify(e?.message || '发送失败', 'error') } finally { setContactBusy(false) }
  }

  async function save() {
    if (!uid || !itemId.trim()) return notify('请选择账号并填写商品 ID', 'error')
    setSaving(true); setError('')
    try {
      await saveExternalInfoRule(uid, { itemId: itemId.trim(), enabled, contactId: contactId.trim(), messageText: messageText.trim() })
      const result = await getExternalInfoRules(uid)
      setRules(result.rules || [])
      notify('站外信息规则已保存', 'success')
    } catch (e: any) { setError(e?.message || '保存失败'); notify(e?.message || '保存失败', 'error') }
    finally { setSaving(false) }
  }

  return <div className={compact ? 'mobile-page mobile-page-stack' : 'page-root'}>
    {compact ? <TopBar title="站外信息自动发送" /> : <HubTabs tabs={HUB_PRESETS.automation} />}
    <main className={compact ? 'mobile-content-stack' : 'p-4 md:p-6 space-y-4'}>
      <section className={compact ? 'mobile-surface-card p-4 space-y-4' : 'surface-card rounded-2xl p-5 space-y-4'}>
        <header><h1 className="text-[16px] font-semibold" style={{ color: 'var(--text-main)' }}>站外信息自动发送</h1><p className="mt-1 text-[12px]" style={{ color: 'var(--text-secondary)' }}>收到所选商品的买家消息时，发送该商品已审核通过的指定联系方式。</p></header>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />开启规则</label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>闲鱼账号<select className="input w-full" value={uid} onChange={(e) => setUid(e.target.value)} disabled={loading}>{active.map((a) => <option key={a.uid} value={a.uid}>{a.nick || a.uid}</option>)}</select></label>
          <label className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>商品 ID<input className="input w-full" value={itemId} onChange={(e) => setItemId(e.target.value)} placeholder="填入适用商品 ID" /></label>
          <label className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>联系方式 ID<input className="input w-full" value={contactId} onChange={(e) => setContactId(e.target.value)} placeholder="在聊天窗口的站外信息入口添加并选择" /></label>
          <label className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>发送话术<input className="input w-full" value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="可选，作为规则备注话术" /></label>
        </div>
        <div className="rounded-lg border p-3 text-xs leading-5" style={{ borderColor: 'var(--border-light)', color: 'var(--text-secondary)' }}>联系方式需要从具体会话进入闲鱼接口管理并取得 ID。自动发送只处理私聊买家消息；上游风控拒绝会记录为失败。</div>
        <button className="btn-primary btn-sm" onClick={save} disabled={saving}><Save className="h-4 w-4" />{saving ? '保存中…' : '保存规则'}</button>
        {error && <div className="text-xs" style={{ color: 'var(--danger)' }}>{error}</div>}
      </section>
      {context.sessionId && <section className="surface-card rounded-2xl p-4 space-y-3"><h2 className="text-sm font-semibold">当前会话联系方式</h2><div className="grid gap-2 md:grid-cols-[120px_1fr_1fr_auto]"><select className="input" value={contactType} onChange={(e) => setContactType(Number(e.target.value))}><option value={1}>手机号</option><option value={2}>微信号</option></select><input className="input" value={contactValue} onChange={(e) => setContactValue(e.target.value)} placeholder="联系方式"/><input className="input" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="备注"/><button className="btn-primary btn-sm" disabled={contactBusy} onClick={addContact}><Plus className="h-4 w-4"/>添加</button></div>{contacts.map((c) => <div key={c.contactId} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm"><span>{c.contactType === 1 ? '手机号' : '微信号'} · {c.contactValue} · {c.remark || '无备注'} <small className="text-slate-500">{c.auditStatus === 2 ? '已审核' : '审核中'}</small></span><span className="flex gap-2"><button className="btn-secondary btn-sm" disabled={contactBusy || c.auditStatus !== 2} onClick={() => sendContact(c)}><Send className="h-3.5 w-3.5"/>发送</button><button className="btn-secondary btn-sm" disabled={contactBusy} onClick={async () => { const value = window.prompt('修改联系方式', c.contactValue); if (value == null) return; await updateExternalInfoContact(uid, c.contactId, { context, contactValue: value, remark: c.remark, version: c.version }); await refreshContacts() }}>修改</button><button className="btn-secondary btn-sm" disabled={contactBusy} onClick={async () => { await deleteExternalInfoContact(uid, c.contactId, { context, version: c.version }); await refreshContacts() }}><Trash2 className="h-3.5 w-3.5"/></button></span></div>)}</section>}
      <section className="surface-card rounded-2xl p-4"><div className="mb-3 text-sm font-semibold">当前账号规则</div>{rules.length ? <div className="divide-y">{rules.map((rule) => <button key={rule.itemId} className="flex w-full items-center justify-between py-3 text-left text-sm" onClick={() => { setItemId(rule.itemId); setEnabled(rule.enabled); setContactId(rule.contactId); setMessageText(rule.messageText) }}><span>商品 {rule.itemId}<small className="ml-2 text-xs text-slate-500">联系方式 {rule.contactId || '未选择'}</small></span><span className={rule.enabled ? 'text-emerald-600' : 'text-slate-400'}>{rule.enabled ? '已开启' : '已关闭'}</span></button>)}</div> : <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>暂无规则</p>}</section>
      <section className="surface-card rounded-2xl p-4"><h2 className="mb-3 text-sm font-semibold">发送记录</h2>{logs.length ? <div className="divide-y">{logs.map((log) => <div key={`${log.sessionId}-${log.messageId}`} className="py-2 text-xs"><span>{log.status === 'success' ? '成功' : log.status === 'partial' ? '部分成功' : log.status === 'pending' ? '处理中' : '失败'} · 商品 {log.itemId} · {log.reason}</span><pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap text-slate-500">{JSON.stringify(log.result)}</pre></div>)}</div> : <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>暂无发送记录</p>}</section>
    </main>
  </div>
}
