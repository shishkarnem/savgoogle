import type { Json } from "./jsonType";

export type SystemTables = {
  sav_leads: {
    Row: {
      avg_salary: string | null
      bot_id: string | null
      bot_token: string | null
      calc_salary: string | null
      category: string | null
      channel_name: string | null
      city: string | null
      created_at: string
      department: string | null
      employees_count: string | null
      first_name: string | null
      full_name: string | null
      functionality: string | null
      groupe_id: string | null
      id: string
      last_name: string | null
      pay_model: string | null
      payback: string | null
      photo_url: string | null
      product: string | null
      project: string | null
      project_code: string | null
      promo: string | null
      promo_caps: string | null
      protalk_id: string | null
      real_salary: string | null
      referred_by: string | null
      region_salary: string | null
      sale_percent: number | null
      sale_price: string | null
      segment: string | null
      selected_expert: string | null
      service: string | null
      service_price: string | null
      sphere: string | null
      status: string | null
      status_kp: string | null
      status_kp_chat: string | null
      tariff: string | null
      tariff_sale: string | null
      tariff_sum: string | null
      telegram_client: string | null
      telegram_id: string | null
      telegram_url: string | null
      text_chat: string | null
      text_department: string | null
      text_kp: string | null
      text_price: string | null
      text_soft: string | null
      textslide1: string | null
      textslide2: string | null
      textslide3: string | null
      textslide4: string | null
      token_price: string | null
      updated_at: string
      user_biz: string | null
      username: string | null
    }
    Insert: {
      avg_salary?: string | null
      bot_id?: string | null
      bot_token?: string | null
      calc_salary?: string | null
      category?: string | null
      channel_name?: string | null
      city?: string | null
      created_at?: string
      department?: string | null
      employees_count?: string | null
      first_name?: string | null
      full_name?: string | null
      functionality?: string | null
      groupe_id?: string | null
      id?: string
      last_name?: string | null
      pay_model?: string | null
      payback?: string | null
      photo_url?: string | null
      product?: string | null
      project?: string | null
      project_code?: string | null
      promo?: string | null
      promo_caps?: string | null
      protalk_id?: string | null
      real_salary?: string | null
      referred_by?: string | null
      region_salary?: string | null
      sale_percent?: number | null
      sale_price?: string | null
      segment?: string | null
      selected_expert?: string | null
      service?: string | null
      service_price?: string | null
      sphere?: string | null
      status?: string | null
      status_kp?: string | null
      status_kp_chat?: string | null
      tariff?: string | null
      tariff_sale?: string | null
      tariff_sum?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      telegram_url?: string | null
      text_chat?: string | null
      text_department?: string | null
      text_kp?: string | null
      text_price?: string | null
      text_soft?: string | null
      textslide1?: string | null
      textslide2?: string | null
      textslide3?: string | null
      textslide4?: string | null
      token_price?: string | null
      updated_at?: string
      user_biz?: string | null
      username?: string | null
    }
    Update: {
      avg_salary?: string | null
      bot_id?: string | null
      bot_token?: string | null
      calc_salary?: string | null
      category?: string | null
      channel_name?: string | null
      city?: string | null
      created_at?: string
      department?: string | null
      employees_count?: string | null
      first_name?: string | null
      full_name?: string | null
      functionality?: string | null
      groupe_id?: string | null
      id?: string
      last_name?: string | null
      pay_model?: string | null
      payback?: string | null
      photo_url?: string | null
      product?: string | null
      project?: string | null
      project_code?: string | null
      promo?: string | null
      promo_caps?: string | null
      protalk_id?: string | null
      real_salary?: string | null
      referred_by?: string | null
      region_salary?: string | null
      sale_percent?: number | null
      sale_price?: string | null
      segment?: string | null
      selected_expert?: string | null
      service?: string | null
      service_price?: string | null
      sphere?: string | null
      status?: string | null
      status_kp?: string | null
      status_kp_chat?: string | null
      tariff?: string | null
      tariff_sale?: string | null
      tariff_sum?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      telegram_url?: string | null
      text_chat?: string | null
      text_department?: string | null
      text_kp?: string | null
      text_price?: string | null
      text_soft?: string | null
      textslide1?: string | null
      textslide2?: string | null
      textslide3?: string | null
      textslide4?: string | null
      token_price?: string | null
      updated_at?: string
      user_biz?: string | null
      username?: string | null
    }
    Relationships: []
  }
  sav_notification_templates: {
    Row: {
      created_at: string
      fields: Json | null
      footer_text: string | null
      header_text: string | null
      id: string
      is_active: boolean | null
      media: Json | null
      name: string
      type: string
      updated_at: string
      use_media_caption: boolean | null
    }
    Insert: {
      created_at?: string
      fields?: Json | null
      footer_text?: string | null
      header_text?: string | null
      id?: string
      is_active?: boolean | null
      media?: Json | null
      name: string
      type: string
      updated_at?: string
      use_media_caption?: boolean | null
    }
    Update: {
      created_at?: string
      fields?: Json | null
      footer_text?: string | null
      header_text?: string | null
      id?: string
      is_active?: boolean | null
      media?: Json | null
      name?: string
      type?: string
      updated_at?: string
      use_media_caption?: boolean | null
    }
    Relationships: []
  }
  sav_price_base: {
    Row: {
      created_at: string
      duration: string | null
      features: string | null
      id: string
      messenger_options: string | null
      price: number
      tariff: string
      updated_at: string
    }
    Insert: {
      created_at?: string
      duration?: string | null
      features?: string | null
      id?: string
      messenger_options?: string | null
      price?: number
      tariff: string
      updated_at?: string
    }
    Update: {
      created_at?: string
      duration?: string | null
      features?: string | null
      id?: string
      messenger_options?: string | null
      price?: number
      tariff?: string
      updated_at?: string
    }
    Relationships: []
  }
  sav_price_coefficients: {
    Row: {
      coefficient: number
      created_at: string
      id: string
      indicator: string
      option_name: string
      updated_at: string
    }
    Insert: {
      coefficient?: number
      created_at?: string
      id?: string
      indicator: string
      option_name: string
      updated_at?: string
    }
    Update: {
      coefficient?: number
      created_at?: string
      id?: string
      indicator?: string
      option_name?: string
      updated_at?: string
    }
    Relationships: []
  }
  sav_price_tariffs: {
    Row: {
      category: string | null
      created_at: string
      full_description: string | null
      functionality: string | null
      id: string
      package: string | null
      photo_url: string | null
      price_month: number | null
      segment: string | null
      sphere: string | null
      tariff_name: string
      tariff_type: string | null
      updated_at: string
      video_url: string | null
    }
    Insert: {
      category?: string | null
      created_at?: string
      full_description?: string | null
      functionality?: string | null
      id?: string
      package?: string | null
      photo_url?: string | null
      price_month?: number | null
      segment?: string | null
      sphere?: string | null
      tariff_name: string
      tariff_type?: string | null
      updated_at?: string
      video_url?: string | null
    }
    Update: {
      category?: string | null
      created_at?: string
      full_description?: string | null
      functionality?: string | null
      id?: string
      package?: string | null
      photo_url?: string | null
      price_month?: number | null
      segment?: string | null
      sphere?: string | null
      tariff_name?: string
      tariff_type?: string | null
      updated_at?: string
      video_url?: string | null
    }
    Relationships: []
  }
  sav_sync_sources: {
    Row: {
      created_at: string
      description: string | null
      id: string
      last_synced_at: string | null
      name: string
      sheet_id: string
      sheet_url: string
      sync_function: string
      updated_at: string
    }
    Insert: {
      created_at?: string
      description?: string | null
      id?: string
      last_synced_at?: string | null
      name: string
      sheet_id: string
      sheet_url: string
      sync_function: string
      updated_at?: string
    }
    Update: {
      created_at?: string
      description?: string | null
      id?: string
      last_synced_at?: string | null
      name?: string
      sheet_id?: string
      sheet_url?: string
      sync_function?: string
      updated_at?: string
    }
    Relationships: []
  }
  sav_tariff_notifications: {
    Row: {
      created_at: string
      id: string
      message_id: string | null
      notification_sent: boolean | null
      payment_type: string | null
      tariff_name: string | null
      telegram_id: string | null
      telegram_username: string | null
    }
    Insert: {
      created_at?: string
      id?: string
      message_id?: string | null
      notification_sent?: boolean | null
      payment_type?: string | null
      tariff_name?: string | null
      telegram_id?: string | null
      telegram_username?: string | null
    }
    Update: {
      created_at?: string
      id?: string
      message_id?: string | null
      notification_sent?: boolean | null
      payment_type?: string | null
      tariff_name?: string | null
      telegram_id?: string | null
      telegram_username?: string | null
    }
    Relationships: []
  }
  sav_telegram_profiles: {
    Row: {
      created_at: string
      first_name: string | null
      id: string
      last_name: string | null
      photo_url: string | null
      referral_code: string | null
      referred_by: string | null
      telegram_id: number
      updated_at: string
      username: string | null
    }
    Insert: {
      created_at?: string
      first_name?: string | null
      id?: string
      last_name?: string | null
      photo_url?: string | null
      referral_code?: string | null
      referred_by?: string | null
      telegram_id: number
      updated_at?: string
      username?: string | null
    }
    Update: {
      created_at?: string
      first_name?: string | null
      id?: string
      last_name?: string | null
      photo_url?: string | null
      referral_code?: string | null
      referred_by?: string | null
      telegram_id?: number
      updated_at?: string
      username?: string | null
    }
    Relationships: []
  }
  sav_user_calculations: {
    Row: {
      calculation_type: string
      created_at: string
      data: Json | null
      id: string
      telegram_id: number
      updated_at: string
    }
    Insert: {
      calculation_type: string
      created_at?: string
      data?: Json | null
      id?: string
      telegram_id: number
      updated_at?: string
    }
    Update: {
      calculation_type?: string
      created_at?: string
      data?: Json | null
      id?: string
      telegram_id?: number
      updated_at?: string
    }
    Relationships: []
  }
  savlogs: {
    Row: {
      api_key: string | null
      blocked: string | null
      bot_id: string | null
      bot_reply: string | null
      bot_token: string | null
      channel_id: string | null
      channel_name: string | null
      chat_expert: string | null
      chatid_tariff: string | null
      choose_expert: string | null
      clic_select: string | null
      clic_tariff: string | null
      client_code: string | null
      code_and_start: string | null
      created_at: string | null
      date_clic_expert: string | null
      date_select: string | null
      date_tariff: string | null
      deletion: string | null
      double_block: string | null
      double_start: string | null
      error_id: string | null
      expert: string | null
      fio: string | null
      function_call_params: string | null
      function_error: string | null
      id: number
      id_clic_expert: string | null
      id_tariff: string | null
      last_100_messages: string | null
      last_message: string | null
      llm: string | null
      message_ai_text: string | null
      message_user_text: string | null
      name_no_button: string | null
      partner_name: string | null
      promo: string | null
      recognized_id: string | null
      recognized_name: string | null
      referral_code: string | null
      referred_by: string | null
      sent_expert: string | null
      sent_select: string | null
      sent_tarif: string | null
      server_name: string | null
      start_time: string | null
      telegram_id: string | null
      text_caps: string | null
      text_expert: string | null
      text_select: string | null
      text_split_1: string | null
      text_split_2: string | null
      text_tariff: string | null
      tokens_in_source: number | null
      tokens_out_source: number | null
      tokens_total: number | null
      tokens_user: number | null
      user_message: string | null
      user_social_id: string | null
    }
    Insert: {
      api_key?: string | null
      blocked?: string | null
      bot_id?: string | null
      bot_reply?: string | null
      bot_token?: string | null
      channel_id?: string | null
      channel_name?: string | null
      chat_expert?: string | null
      chatid_tariff?: string | null
      choose_expert?: string | null
      clic_select?: string | null
      clic_tariff?: string | null
      client_code?: string | null
      code_and_start?: string | null
      created_at?: string | null
      date_clic_expert?: string | null
      date_select?: string | null
      date_tariff?: string | null
      deletion?: string | null
      double_block?: string | null
      double_start?: string | null
      error_id?: string | null
      expert?: string | null
      fio?: string | null
      function_call_params?: string | null
      function_error?: string | null
      id?: number
      id_clic_expert?: string | null
      id_tariff?: string | null
      last_100_messages?: string | null
      last_message?: string | null
      llm?: string | null
      message_ai_text?: string | null
      message_user_text?: string | null
      name_no_button?: string | null
      partner_name?: string | null
      promo?: string | null
      recognized_id?: string | null
      recognized_name?: string | null
      referral_code?: string | null
      referred_by?: string | null
      sent_expert?: string | null
      sent_select?: string | null
      sent_tarif?: string | null
      server_name?: string | null
      start_time?: string | null
      telegram_id?: string | null
      text_caps?: string | null
      text_expert?: string | null
      text_select?: string | null
      text_split_1?: string | null
      text_split_2?: string | null
      text_tariff?: string | null
      tokens_in_source?: number | null
      tokens_out_source?: number | null
      tokens_total?: number | null
      tokens_user?: number | null
      user_message?: string | null
      user_social_id?: string | null
    }
    Update: {
      api_key?: string | null
      blocked?: string | null
      bot_id?: string | null
      bot_reply?: string | null
      bot_token?: string | null
      channel_id?: string | null
      channel_name?: string | null
      chat_expert?: string | null
      chatid_tariff?: string | null
      choose_expert?: string | null
      clic_select?: string | null
      clic_tariff?: string | null
      client_code?: string | null
      code_and_start?: string | null
      created_at?: string | null
      date_clic_expert?: string | null
      date_select?: string | null
      date_tariff?: string | null
      deletion?: string | null
      double_block?: string | null
      double_start?: string | null
      error_id?: string | null
      expert?: string | null
      fio?: string | null
      function_call_params?: string | null
      function_error?: string | null
      id?: number
      id_clic_expert?: string | null
      id_tariff?: string | null
      last_100_messages?: string | null
      last_message?: string | null
      llm?: string | null
      message_ai_text?: string | null
      message_user_text?: string | null
      name_no_button?: string | null
      partner_name?: string | null
      promo?: string | null
      recognized_id?: string | null
      recognized_name?: string | null
      referral_code?: string | null
      referred_by?: string | null
      sent_expert?: string | null
      sent_select?: string | null
      sent_tarif?: string | null
      server_name?: string | null
      start_time?: string | null
      telegram_id?: string | null
      text_caps?: string | null
      text_expert?: string | null
      text_select?: string | null
      text_split_1?: string | null
      text_split_2?: string | null
      text_tariff?: string | null
      tokens_in_source?: number | null
      tokens_out_source?: number | null
      tokens_total?: number | null
      tokens_user?: number | null
      user_message?: string | null
      user_social_id?: string | null
    }
    Relationships: []
  }
  site_text: {
    Row: {
      created_at: string
      id: string
      key: string
      olbanian: string | null
      ru: string | null
      updated_at: string
    }
    Insert: {
      created_at?: string
      id?: string
      key: string
      olbanian?: string | null
      ru?: string | null
      updated_at?: string
    }
    Update: {
      created_at?: string
      id?: string
      key?: string
      olbanian?: string | null
      ru?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  staff: {
    Row: {
      created_at: string
      fio: string | null
      id: string
      partner_code: string | null
      position: string | null
      promo: string | null
      status: string | null
      telegram: string | null
      timestamp: string | null
      updated_at: string
    }
    Insert: {
      created_at?: string
      fio?: string | null
      id?: string
      partner_code?: string | null
      position?: string | null
      promo?: string | null
      status?: string | null
      telegram?: string | null
      timestamp?: string | null
      updated_at?: string
    }
    Update: {
      created_at?: string
      fio?: string | null
      id?: string
      partner_code?: string | null
      position?: string | null
      promo?: string | null
      status?: string | null
      telegram?: string | null
      timestamp?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  status_config: {
    Row: {
      available_actions: string | null
      client_list: string | null
      consultation_check: string | null
      contract_check: string | null
      created_at: string
      expert_percent: number | null
      id: string
      partner_percent: number | null
      payout_by_clients: string | null
      registration_check: string | null
      sort_order: number | null
      status_name: string
      updated_at: string
    }
    Insert: {
      available_actions?: string | null
      client_list?: string | null
      consultation_check?: string | null
      contract_check?: string | null
      created_at?: string
      expert_percent?: number | null
      id?: string
      partner_percent?: number | null
      payout_by_clients?: string | null
      registration_check?: string | null
      sort_order?: number | null
      status_name: string
      updated_at?: string
    }
    Update: {
      available_actions?: string | null
      client_list?: string | null
      consultation_check?: string | null
      contract_check?: string | null
      created_at?: string
      expert_percent?: number | null
      id?: string
      partner_percent?: number | null
      payout_by_clients?: string | null
      registration_check?: string | null
      sort_order?: number | null
      status_name?: string
      updated_at?: string
    }
    Relationships: []
  }
  user_access: {
    Row: {
      allowed_pages: string[]
      created_at: string
      id: string
      is_superuser: boolean
      role_name: string | null
      telegram_id: string
      updated_at: string
    }
    Insert: {
      allowed_pages?: string[]
      created_at?: string
      id?: string
      is_superuser?: boolean
      role_name?: string | null
      telegram_id: string
      updated_at?: string
    }
    Update: {
      allowed_pages?: string[]
      created_at?: string
      id?: string
      is_superuser?: boolean
      role_name?: string | null
      telegram_id?: string
      updated_at?: string
    }
    Relationships: []
  }
};
