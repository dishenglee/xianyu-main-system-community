UPDATE message_live_state AS session
SET peer_nick = COALESCE((
    SELECT NULLIF(TRIM(history.sender_nick), '')
    FROM message_history_cache AS history
    WHERE history.uid = session.uid
      AND history.session_id = session.session_id
      AND history.is_self = 0
      AND history.sender_nick <> session.peer_uid
      AND TRIM(history.sender_nick) <> ''
      AND history.sender_nick NOT IN (
          '你有一条新消息', '您有一条新消息', '交易消息',
          '未知', '未知会话', '未知账号', '未知客户'
      )
      AND lower(history.sender_nick) NOT LIKE '%快给ta一个评价%'
      AND history.sender_nick NOT LIKE '%待付款%'
      AND history.sender_nick NOT LIKE '%等待你发货%'
      AND history.sender_nick NOT LIKE '%待发货%'
      AND history.sender_nick NOT LIKE '%记得及时发货%'
      AND history.sender_nick NOT LIKE '%去发货%'
      AND history.sender_nick NOT LIKE '%退款成功%'
      AND history.sender_nick NOT LIKE '%闲鱼小红花%'
      AND history.sender_nick NOT LIKE '用户_%'
      AND history.sender_nick NOT LIKE 'tbNick_%'
      AND history.sender_nick NOT GLOB '[0-9]*'
    ORDER BY history.version DESC, history.ts DESC
    LIMIT 1
), '')
WHERE session.session_type = 1
  AND (
      session.peer_nick = '交易消息'
      OR lower(session.peer_nick) LIKE '%快给ta一个评价%'
  );

UPDATE message_live_state AS session
SET self_role = (
        SELECT CASE
            WHEN lower(history.card_meta) LIKE '%role=seller%' THEN 'seller'
            WHEN lower(history.card_meta) LIKE '%role=buyer%' THEN 'buyer'
        END
        FROM message_history_cache AS history
        WHERE history.uid = session.uid
          AND history.session_id = session.session_id
          AND (
              lower(history.card_meta) LIKE '%role=seller%'
              OR lower(history.card_meta) LIKE '%role=buyer%'
          )
        ORDER BY history.version DESC, history.ts DESC
        LIMIT 1
    ),
    peer_role = (
        SELECT CASE
            WHEN lower(history.card_meta) LIKE '%role=seller%' THEN 'buyer'
            WHEN lower(history.card_meta) LIKE '%role=buyer%' THEN 'seller'
        END
        FROM message_history_cache AS history
        WHERE history.uid = session.uid
          AND history.session_id = session.session_id
          AND (
              lower(history.card_meta) LIKE '%role=seller%'
              OR lower(history.card_meta) LIKE '%role=buyer%'
          )
        ORDER BY history.version DESC, history.ts DESC
        LIMIT 1
    )
WHERE session.session_type = 1
  AND EXISTS (
      SELECT 1
      FROM message_history_cache AS history
      WHERE history.uid = session.uid
        AND history.session_id = session.session_id
        AND (
            lower(history.card_meta) LIKE '%role=seller%'
            OR lower(history.card_meta) LIKE '%role=buyer%'
        )
  );
