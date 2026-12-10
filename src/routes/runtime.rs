use axum::{extract::State, response::Json, Extension};
use serde_json::{json, Value};

use crate::{
    models::{auth::RequestIdentity, runtime::RuntimeInspection},
    routes::{error::ResponseError, tenant::ensure_admin_or_legacy},
    state::AppState,
};

pub(crate) async fn runtime(
    State(state): State<AppState>,
    Extension(identity): Extension<RequestIdentity>,
) -> Result<Json<Value>, ResponseError> {
    ensure_admin_or_legacy(&state, &identity)?;
    let inspection: RuntimeInspection = state
        .runtime()
        .inspection(state.config().service_name.clone());
    let mut value = serde_json::to_value(inspection).unwrap_or_else(|_| json!({}));
    if let Some(object) = value.as_object_mut() {
        object.insert(
            "git_sha".to_string(),
            json!(
                std::env::var("YUGUANJIA_GIT_SHA").unwrap_or_else(|_| option_env!(
                    "YUGUANJIA_GIT_SHA"
                )
                .unwrap_or("unknown")
                .to_string())
            ),
        );
    }
    Ok(Json(value))
}

pub(crate) async fn runtime_profile(
    State(state): State<AppState>,
    Extension(identity): Extension<RequestIdentity>,
) -> Result<Json<Value>, ResponseError> {
    ensure_admin_or_legacy(&state, &identity)?;
    Ok(Json(json!({
        "service": state.config().service_name,
        "version": env!("CARGO_PKG_VERSION"),
        "state_backend": "sqlite",
        "transport_mode": "ws",
    })))
}
