use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::Row;

use crate::{
    routes::accounts::shared::{first_ret_string, successful_upstream_app_request},
    state::AppState,
    xianyu_client::load_location,
};

const VERSION: &str = "1.0";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalInfoRule {
    pub uid: String,
    pub item_id: String,
    pub enabled: bool,
    pub contact_id: String,
    pub message_text: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalInfoContact {
    pub contact_id: String,
    pub contact_type: i64,
    pub contact_value: String,
    pub remark: String,
    pub version: String,
    pub audit_status: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactContext {
    pub session_id: String,
    pub receiver_id: String,
    pub item_id: String,
}

pub async fn list_rules(state: &AppState, uid: &str) -> Result<Vec<ExternalInfoRule>, String> {
    let rows = sqlx::query("SELECT uid,item_id,enabled,contact_id,message_text,updated_at FROM external_info_rules WHERE uid=? ORDER BY item_id")
        .bind(uid).fetch_all(state.storage().xianyu()).await.map_err(|e| e.to_string())?;
    Ok(rows.into_iter().map(|row| ExternalInfoRule {
        uid: row.get("uid"), item_id: row.get("item_id"), enabled: row.get::<i64,_>("enabled") != 0,
        contact_id: row.get("contact_id"), message_text: row.get("message_text"), updated_at: row.get("updated_at"),
    }).collect())
}

pub async fn list_logs(state: &AppState, uid: &str) -> Result<Vec<Value>, String> {
    let rows = sqlx::query("SELECT item_id,session_id,peer_uid,message_id,contact_id,trigger_reason,status,result_json,created_at FROM external_info_send_log WHERE uid=? ORDER BY id DESC LIMIT 100")
        .bind(uid).fetch_all(state.storage().xianyu()).await.map_err(|e| e.to_string())?;
    Ok(rows.into_iter().map(|row| json!({
        "itemId": row.get::<String,_>("item_id"), "sessionId": row.get::<String,_>("session_id"),
        "peerUid": row.get::<String,_>("peer_uid"), "messageId": row.get::<String,_>("message_id"),
        "contactId": row.get::<String,_>("contact_id"), "reason": row.get::<String,_>("trigger_reason"),
        "status": row.get::<String,_>("status"), "result": serde_json::from_str::<Value>(&row.get::<String,_>("result_json")).unwrap_or(Value::Null),
        "createdAt": row.get::<i64,_>("created_at")
    })).collect())
}

pub async fn save_rule(state: &AppState, uid: &str, item_id: &str, enabled: bool, contact_id: &str, message_text: &str) -> Result<(), String> {
    if item_id.trim().is_empty() { return Err("商品 ID 不能为空".into()); }
    sqlx::query("INSERT INTO external_info_rules(uid,item_id,enabled,contact_id,message_text,updated_at) VALUES(?,?,?,?,?,unixepoch()) ON CONFLICT(uid,item_id) DO UPDATE SET enabled=excluded.enabled,contact_id=excluded.contact_id,message_text=excluded.message_text,updated_at=excluded.updated_at")
        .bind(uid).bind(item_id.trim()).bind(i64::from(enabled)).bind(contact_id.trim()).bind(message_text.trim())
        .execute(state.storage().xianyu()).await.map_err(|e| e.to_string())?;
    Ok(())
}

pub async fn contacts(state: &AppState, uid: &str, ctx: &ContactContext) -> Result<Value, String> {
    let payload = call(state, uid, "mtop.taobao.idle.ad.crm.seller.contact.query", ctx, json!({})).await?;
    let data = payload.get("data").cloned().unwrap_or_else(|| json!({}));
    let mut flattened = Vec::new();
    if let Some(groups) = data.get("contactsByType").and_then(Value::as_object) {
        for values in groups.values().filter_map(Value::as_array) {
            for contact in values {
                let row = ExternalInfoContact {
                    contact_id: contact.get("contactId").map(value_string).unwrap_or_default(),
                    contact_type: contact.get("contactType").and_then(Value::as_i64).unwrap_or(0),
                    contact_value: contact.get("contactValue").and_then(Value::as_str).unwrap_or_default().to_string(),
                    remark: contact.get("remark").and_then(Value::as_str).unwrap_or_default().to_string(),
                    version: contact.get("version").map(value_string).unwrap_or_default(),
                    audit_status: contact.get("auditStatus").and_then(Value::as_i64).unwrap_or(0),
                };
                sqlx::query("INSERT INTO external_info_contacts(uid,item_id,contact_id,contact_type,contact_value,remark,version,audit_status,updated_at) VALUES(?,?,?,?,?,?,?,?,unixepoch()) ON CONFLICT(uid,item_id,contact_id) DO UPDATE SET contact_type=excluded.contact_type,contact_value=excluded.contact_value,remark=excluded.remark,version=excluded.version,audit_status=excluded.audit_status,updated_at=excluded.updated_at")
                    .bind(uid).bind(&ctx.item_id).bind(&row.contact_id).bind(row.contact_type).bind(&row.contact_value).bind(&row.remark).bind(&row.version).bind(row.audit_status).execute(state.storage().xianyu()).await.map_err(|e|e.to_string())?;
                flattened.push(serde_json::to_value(row).unwrap_or(Value::Null));
            }
        }
    }
    Ok(json!({"contacts":flattened,"ret":first_ret_string(&payload),"raw":payload}))
}

pub async fn mutate_contact(state: &AppState, uid: &str, ctx: &ContactContext, api: &str, fields: Value) -> Result<Value, String> {
    let payload = call(state, uid, api, ctx, fields).await?;
    Ok(json!({"ret":first_ret_string(&payload),"raw":payload}))
}

pub async fn send(state: &AppState, uid: &str, ctx: &ContactContext, contact_id: &str) -> Result<Value, String> {
    let result = call(state, uid, "mtop.taobao.idle.ad.crm.seller.contact.send", ctx, json!({"contactId":contact_id})).await?;
    Ok(json!({"ret":first_ret_string(&result),"raw":result}))
}

pub async fn automatic_send(state: &AppState, uid: &str, event: &crate::routes::accounts::LiveMessageEvent) -> Result<bool, String> {
    let message_id = if !event.upstream_message_id.trim().is_empty() { &event.upstream_message_id } else { &event.message_id };
    if message_id.trim().is_empty() || event.item_id.trim().is_empty() { return Ok(false); }
    let rule = sqlx::query("SELECT contact_id,message_text FROM external_info_rules WHERE uid=? AND item_id=? AND enabled=1")
        .bind(uid).bind(&event.item_id).fetch_optional(state.storage().xianyu()).await.map_err(|e|e.to_string())?;
    let Some(rule) = rule else { return Ok(false); };
    let inserted = sqlx::query("INSERT OR IGNORE INTO external_info_send_log(uid,item_id,session_id,peer_uid,message_id,trigger_reason,status,created_at) VALUES(?,?,?,?,?,'收到买家消息','pending',unixepoch())")
        .bind(uid).bind(&event.item_id).bind(&event.session_id).bind(&event.peer_uid).bind(message_id).execute(state.storage().xianyu()).await.map_err(|e|e.to_string())?;
    if inserted.rows_affected() == 0 { return Ok(false); }
    let contact_id: String = rule.get("contact_id");
    let message_text: String = rule.get("message_text");
    if contact_id.is_empty() {
        finish_log(state, uid, &event.session_id, message_id, "skipped", &json!({"reason":"未选择联系方式"})).await?;
        return Ok(false);
    }
    let ctx = ContactContext { session_id:event.session_id.clone(), receiver_id:event.peer_uid.clone(), item_id:event.item_id.clone() };
    let result = send(state, uid, &ctx, &contact_id).await;
    let contact_ok = result.as_ref().is_ok_and(|v| v["ret"].as_str().unwrap_or("").starts_with("SUCCESS"));
    let mut raw = result.unwrap_or_else(|error| json!({"error":error}));
    let mut status = if contact_ok { "success" } else { "failed" };
    if contact_ok && !message_text.trim().is_empty() {
        let reply = crate::routes::accounts::messages::pc_send_message_internal(
            axum::extract::State(state.clone()),
            axum::Extension(crate::models::auth::RequestIdentity::new("system".into(), "admin".into(), false, true)),
            axum::extract::Json(crate::routes::accounts::messages::PcSendPayload { uid:uid.to_string(), session_id:event.session_id.clone(), to_uid:event.peer_uid.clone(), content:message_text, reply_to_message_id:String::new(), reply_to_text:String::new() })
        ).await;
        match reply { Ok(response) => raw["messageReply"] = response.0, Err(error) => { status="partial"; raw["messageReplyError"] = json!(error.to_string()); } }
    }
    finish_log(state, uid, &event.session_id, message_id, status, &raw).await?;
    Ok(status == "success")
}

async fn finish_log(state:&AppState, uid:&str, session_id:&str, message_id:&str, status:&str, raw:&Value)->Result<(),String>{
    sqlx::query("UPDATE external_info_send_log SET status=?,result_json=? WHERE uid=? AND session_id=? AND message_id=?")
        .bind(status).bind(raw.to_string()).bind(uid).bind(session_id).bind(message_id).execute(state.storage().xianyu()).await.map_err(|e|e.to_string())?; Ok(())
}

async fn call(state:&AppState, uid:&str, api:&str, ctx:&ContactContext, fields:Value)->Result<Value,String>{
    let location=load_location(state.storage().accounts(),uid).await.unwrap_or_default();
    let mut request=json!({"sessionId":ctx.session_id,"receiverId":ctx.receiver_id,"itemId":ctx.item_id,"isOldFriendly":"false","_from__":"fishflutterboost","wh_ttid":"native"});
    if let Some(map)=fields.as_object(){for (k,v) in map {request[k]=v.clone();}}
    let data=if api=="mtop.taobao.idleitem.external.referral.check" {json!({"fishAdCode":location.fish_ad_code,"gps":location.gps,"itemId":ctx.item_id})} else {json!({"fishAdCode":location.fish_ad_code,"gps":location.gps,"requestJson":request.to_string()})};
    successful_upstream_app_request(state,uid,api,VERSION,data).await
}

fn value_string(value:&Value)->String { value.as_str().map(str::to_string).unwrap_or_else(||value.to_string()) }
