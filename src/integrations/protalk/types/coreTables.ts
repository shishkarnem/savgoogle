import type { Json } from "./jsonType";

export type CoreTables = {
  access_roles: {
    Row: {
      allowed_pages: string[]
      created_at: string
      description: string | null
      id: string
      is_system: boolean
      name: string
      updated_at: string
    }
    Insert: {
      allowed_pages?: string[]
      created_at?: string
      description?: string | null
      id?: string
      is_system?: boolean
      name: string
      updated_at?: string
    }
    Update: {
      allowed_pages?: string[]
      created_at?: string
      description?: string | null
      id?: string
      is_system?: boolean
      name?: string
      updated_at?: string
    }
    Relationships: []
  }
  ai_agent_configs: {
    Row: {
      active_model_override: string | null
      agent_key: string
      created_at: string
      extra_config: Json | null
      fallback_model: string | null
      fallback_provider: string
      gateway_url: string
      id: string
      is_active: boolean
      label: string
      last_fallback_at: string | null
      model: string
      provider: string
      system_prompt: string
      temperature: number | null
      updated_at: string
    }
    Insert: {
      active_model_override?: string | null
      agent_key: string
      created_at?: string
      extra_config?: Json | null
      fallback_model?: string | null
      fallback_provider?: string
      gateway_url?: string
      id?: string
      is_active?: boolean
      label?: string
      last_fallback_at?: string | null
      model?: string
      provider?: string
      system_prompt?: string
      temperature?: number | null
      updated_at?: string
    }
    Update: {
      active_model_override?: string | null
      agent_key?: string
      created_at?: string
      extra_config?: Json | null
      fallback_model?: string | null
      fallback_provider?: string
      gateway_url?: string
      id?: string
      is_active?: boolean
      label?: string
      last_fallback_at?: string | null
      model?: string
      provider?: string
      system_prompt?: string
      temperature?: number | null
      updated_at?: string
    }
    Relationships: []
  }
  broadcast_logs: {
    Row: {
      broadcast_id: string | null
      chat_id: string
      created_at: string
      error_reason: string | null
      fio: string | null
      id: string
      message_text: string | null
      send_time_ms: number | null
      status: string
      telegram: string | null
      username: string | null
    }
    Insert: {
      broadcast_id?: string | null
      chat_id: string
      created_at?: string
      error_reason?: string | null
      fio?: string | null
      id?: string
      message_text?: string | null
      send_time_ms?: number | null
      status?: string
      telegram?: string | null
      username?: string | null
    }
    Update: {
      broadcast_id?: string | null
      chat_id?: string
      created_at?: string
      error_reason?: string | null
      fio?: string | null
      id?: string
      message_text?: string | null
      send_time_ms?: number | null
      status?: string
      telegram?: string | null
      username?: string | null
    }
    Relationships: [
      {
        foreignKeyName: "broadcast_logs_broadcast_id_fkey"
        columns: ["broadcast_id"]
        isOneToOne: false
        referencedRelation: "broadcasts"
        referencedColumns: ["id"]
      },
    ]
  }
  broadcasts: {
    Row: {
      chat_ids: string | null
      created_at: string
      date_sent: string | null
      id: string
      message: string | null
      status: string | null
    }
    Insert: {
      chat_ids?: string | null
      created_at?: string
      date_sent?: string | null
      id?: string
      message?: string | null
      status?: string | null
    }
    Update: {
      chat_ids?: string | null
      created_at?: string
      date_sent?: string | null
      id?: string
      message?: string | null
      status?: string | null
    }
    Relationships: []
  }
  contract_urls: {
    Row: {
      contract_id: string
      created_at: string
      form_url: string
      id: string
      label: string
      script_url: string
      updated_at: string
      view_url: string | null
    }
    Insert: {
      contract_id: string
      created_at?: string
      form_url: string
      id?: string
      label: string
      script_url: string
      updated_at?: string
      view_url?: string | null
    }
    Update: {
      contract_id?: string
      created_at?: string
      form_url?: string
      id?: string
      label?: string
      script_url?: string
      updated_at?: string
      view_url?: string | null
    }
    Relationships: []
  }
  contracts: {
    Row: {
      address: string | null
      bank: string | null
      bik: string | null
      city: string | null
      code: string | null
      company_name: string | null
      contract_type: string
      contract_url: string | null
      created_at: string
      date_now: string | null
      email: string | null
      form_url: string | null
      full_name: string | null
      full_name_ai: string | null
      full_name_dr: string | null
      full_name_for: string | null
      id: string
      inn: string | null
      kpp: string | null
      ks: string | null
      ogrn: string | null
      passport: string | null
      passport_date: string | null
      passport_issued: string | null
      phone: string | null
      raw_json: Json | null
      rs: string | null
      status: string | null
      updated_at: string
      ur_address: string | null
    }
    Insert: {
      address?: string | null
      bank?: string | null
      bik?: string | null
      city?: string | null
      code?: string | null
      company_name?: string | null
      contract_type: string
      contract_url?: string | null
      created_at?: string
      date_now?: string | null
      email?: string | null
      form_url?: string | null
      full_name?: string | null
      full_name_ai?: string | null
      full_name_dr?: string | null
      full_name_for?: string | null
      id?: string
      inn?: string | null
      kpp?: string | null
      ks?: string | null
      ogrn?: string | null
      passport?: string | null
      passport_date?: string | null
      passport_issued?: string | null
      phone?: string | null
      raw_json?: Json | null
      rs?: string | null
      status?: string | null
      updated_at?: string
      ur_address?: string | null
    }
    Update: {
      address?: string | null
      bank?: string | null
      bik?: string | null
      city?: string | null
      code?: string | null
      company_name?: string | null
      contract_type?: string
      contract_url?: string | null
      created_at?: string
      date_now?: string | null
      email?: string | null
      form_url?: string | null
      full_name?: string | null
      full_name_ai?: string | null
      full_name_dr?: string | null
      full_name_for?: string | null
      id?: string
      inn?: string | null
      kpp?: string | null
      ks?: string | null
      ogrn?: string | null
      passport?: string | null
      passport_date?: string | null
      passport_issued?: string | null
      phone?: string | null
      raw_json?: Json | null
      rs?: string | null
      status?: string | null
      updated_at?: string
      ur_address?: string | null
    }
    Relationships: []
  }
  crm: {
    Row: {
      available_skills: string | null
      block_date: string | null
      bot_id: string | null
      card_or_account: string | null
      channel: string | null
      chat_id: string | null
      comment: string | null
      contract_check: string | null
      contract_from_chat: string | null
      contract_link: string | null
      created_at: string
      expert_clients: string | null
      expert_clients_check: string | null
      expert_description: string | null
      fio: string | null
      fio_code_tg: string | null
      id: string
      last_message: string | null
      launch_date: string | null
      partner_clients: string | null
      partner_clients_check: string | null
      partner_code: string | null
      personal_chat_id: string | null
      photo_url: string | null
      progress: string | null
      promo: string | null
      pseudonym: string | null
      reg_check: string | null
      registration_date: string | null
      registration_type: string | null
      reminder_status: string | null
      reminder_text: string | null
      reminder_time: string | null
      send_status: string | null
      status: string | null
      status_hand: string | null
      telegram: string | null
      telegram_id: string | null
      training: boolean | null
      updated_at: string
    }
    Insert: {
      available_skills?: string | null
      block_date?: string | null
      bot_id?: string | null
      card_or_account?: string | null
      channel?: string | null
      chat_id?: string | null
      comment?: string | null
      contract_check?: string | null
      contract_from_chat?: string | null
      contract_link?: string | null
      created_at?: string
      expert_clients?: string | null
      expert_clients_check?: string | null
      expert_description?: string | null
      fio?: string | null
      fio_code_tg?: string | null
      id?: string
      last_message?: string | null
      launch_date?: string | null
      partner_clients?: string | null
      partner_clients_check?: string | null
      partner_code?: string | null
      personal_chat_id?: string | null
      photo_url?: string | null
      progress?: string | null
      promo?: string | null
      pseudonym?: string | null
      reg_check?: string | null
      registration_date?: string | null
      registration_type?: string | null
      reminder_status?: string | null
      reminder_text?: string | null
      reminder_time?: string | null
      send_status?: string | null
      status?: string | null
      status_hand?: string | null
      telegram?: string | null
      telegram_id?: string | null
      training?: boolean | null
      updated_at?: string
    }
    Update: {
      available_skills?: string | null
      block_date?: string | null
      bot_id?: string | null
      card_or_account?: string | null
      channel?: string | null
      chat_id?: string | null
      comment?: string | null
      contract_check?: string | null
      contract_from_chat?: string | null
      contract_link?: string | null
      created_at?: string
      expert_clients?: string | null
      expert_clients_check?: string | null
      expert_description?: string | null
      fio?: string | null
      fio_code_tg?: string | null
      id?: string
      last_message?: string | null
      launch_date?: string | null
      partner_clients?: string | null
      partner_clients_check?: string | null
      partner_code?: string | null
      personal_chat_id?: string | null
      photo_url?: string | null
      progress?: string | null
      promo?: string | null
      pseudonym?: string | null
      reg_check?: string | null
      registration_date?: string | null
      registration_type?: string | null
      reminder_status?: string | null
      reminder_text?: string | null
      reminder_time?: string | null
      send_status?: string | null
      status?: string | null
      status_hand?: string | null
      telegram?: string | null
      telegram_id?: string | null
      training?: boolean | null
      updated_at?: string
    }
    Relationships: []
  }
  experts: {
    Row: {
      created_at: string
      fio: string | null
      id: string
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
      promo?: string | null
      status?: string | null
      telegram?: string | null
      timestamp?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  knowledge: {
    Row: {
      answer: string | null
      category: string | null
      content: string | null
      created_at: string
      files: string | null
      id: string
      updated_at: string
    }
    Insert: {
      answer?: string | null
      category?: string | null
      content?: string | null
      created_at?: string
      files?: string | null
      id?: string
      updated_at?: string
    }
    Update: {
      answer?: string | null
      category?: string | null
      content?: string | null
      created_at?: string
      files?: string | null
      id?: string
      updated_at?: string
    }
    Relationships: []
  }
  laws: {
    Row: {
      a: string | null
      a_olbanian: string | null
      created_at: string
      id: string
      q: string | null
      q_olbanian: string | null
      updated_at: string
    }
    Insert: {
      a?: string | null
      a_olbanian?: string | null
      created_at?: string
      id?: string
      q?: string | null
      q_olbanian?: string | null
      updated_at?: string
    }
    Update: {
      a?: string | null
      a_olbanian?: string | null
      created_at?: string
      id?: string
      q?: string | null
      q_olbanian?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  leads: {
    Row: {
      act_date: string | null
      act_send_time: string | null
      act_sum: string | null
      ai_employee_cost: string | null
      ai_tokens_price: string | null
      avg_salary: string | null
      chat_id: string | null
      city: string | null
      client_description: string | null
      client_status: string | null
      client_telegram: string | null
      code: string | null
      company: string | null
      created_at: string
      department: string | null
      discounted_price: string | null
      employees: string | null
      expert_chat_id: string | null
      expert_code: string | null
      expert_datetime: string | null
      expert_name: string | null
      expert_payout: string | null
      expert_payout_date: string | null
      expert_percent: string | null
      expert_reg: string | null
      expert_text: string | null
      fio: string | null
      functionality: string | null
      id: string
      messenger: string | null
      partner_chat_id: string | null
      partner_code: string | null
      partner_datetime: string | null
      partner_name: string | null
      partner_payout: string | null
      partner_payout_date: string | null
      partner_percent: string | null
      partner_reg: string | null
      partner_status: string | null
      partner_text: string | null
      payback: string | null
      product: string | null
      promo: string | null
      real_salary: string | null
      referral_code: string | null
      referred_by: string | null
      region_salary: string | null
      script_id: string | null
      selected_expert: string | null
      service: string | null
      service_type: string | null
      software_price: string | null
      status: string | null
      sum: number | null
      telegram_id: string | null
      text_calculation: string | null
      text_department: string | null
      text_kp: string | null
      text_software: string | null
      timestamp: string | null
      updated_at: string
    }
    Insert: {
      act_date?: string | null
      act_send_time?: string | null
      act_sum?: string | null
      ai_employee_cost?: string | null
      ai_tokens_price?: string | null
      avg_salary?: string | null
      chat_id?: string | null
      city?: string | null
      client_description?: string | null
      client_status?: string | null
      client_telegram?: string | null
      code?: string | null
      company?: string | null
      created_at?: string
      department?: string | null
      discounted_price?: string | null
      employees?: string | null
      expert_chat_id?: string | null
      expert_code?: string | null
      expert_datetime?: string | null
      expert_name?: string | null
      expert_payout?: string | null
      expert_payout_date?: string | null
      expert_percent?: string | null
      expert_reg?: string | null
      expert_text?: string | null
      fio?: string | null
      functionality?: string | null
      id?: string
      messenger?: string | null
      partner_chat_id?: string | null
      partner_code?: string | null
      partner_datetime?: string | null
      partner_name?: string | null
      partner_payout?: string | null
      partner_payout_date?: string | null
      partner_percent?: string | null
      partner_reg?: string | null
      partner_status?: string | null
      partner_text?: string | null
      payback?: string | null
      product?: string | null
      promo?: string | null
      real_salary?: string | null
      referral_code?: string | null
      referred_by?: string | null
      region_salary?: string | null
      script_id?: string | null
      selected_expert?: string | null
      service?: string | null
      service_type?: string | null
      software_price?: string | null
      status?: string | null
      sum?: number | null
      telegram_id?: string | null
      text_calculation?: string | null
      text_department?: string | null
      text_kp?: string | null
      text_software?: string | null
      timestamp?: string | null
      updated_at?: string
    }
    Update: {
      act_date?: string | null
      act_send_time?: string | null
      act_sum?: string | null
      ai_employee_cost?: string | null
      ai_tokens_price?: string | null
      avg_salary?: string | null
      chat_id?: string | null
      city?: string | null
      client_description?: string | null
      client_status?: string | null
      client_telegram?: string | null
      code?: string | null
      company?: string | null
      created_at?: string
      department?: string | null
      discounted_price?: string | null
      employees?: string | null
      expert_chat_id?: string | null
      expert_code?: string | null
      expert_datetime?: string | null
      expert_name?: string | null
      expert_payout?: string | null
      expert_payout_date?: string | null
      expert_percent?: string | null
      expert_reg?: string | null
      expert_text?: string | null
      fio?: string | null
      functionality?: string | null
      id?: string
      messenger?: string | null
      partner_chat_id?: string | null
      partner_code?: string | null
      partner_datetime?: string | null
      partner_name?: string | null
      partner_payout?: string | null
      partner_payout_date?: string | null
      partner_percent?: string | null
      partner_reg?: string | null
      partner_status?: string | null
      partner_text?: string | null
      payback?: string | null
      product?: string | null
      promo?: string | null
      real_salary?: string | null
      referral_code?: string | null
      referred_by?: string | null
      region_salary?: string | null
      script_id?: string | null
      selected_expert?: string | null
      service?: string | null
      service_type?: string | null
      software_price?: string | null
      status?: string | null
      sum?: number | null
      telegram_id?: string | null
      text_calculation?: string | null
      text_department?: string | null
      text_kp?: string | null
      text_software?: string | null
      timestamp?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  logs: {
    Row: {
      api_key: string | null
      bot_id: string | null
      bot_reply: string | null
      bot_token: string | null
      channel_id: string | null
      channel_name: string | null
      code_and_start: string | null
      created_at: string | null
      deletion: string | null
      double_block: string | null
      double_start: string | null
      error_id: string | null
      fio: string | null
      function_call_params: string | null
      function_error: string | null
      id: number
      last_100_messages: string | null
      last_message: string | null
      llm: string | null
      message_ai_text: string | null
      message_user_text: string | null
      name_no_button: string | null
      partner_code: string | null
      progress: string | null
      promo: string | null
      promo_caps: string | null
      recognized_id: string | null
      recognized_name: string | null
      sale_price: string | null
      server_name: string | null
      start_code_text: string | null
      start_time: string | null
      status: string | null
      status_code: string | null
      telegram_client: string | null
      telegram_id: string | null
      text_split_1: string | null
      text_split_2: string | null
      tokens_in_source: number | null
      tokens_out_source: number | null
      tokens_total: number | null
      tokens_user: number | null
      user_message: string | null
      user_social_id: string | null
    }
    Insert: {
      api_key?: string | null
      bot_id?: string | null
      bot_reply?: string | null
      bot_token?: string | null
      channel_id?: string | null
      channel_name?: string | null
      code_and_start?: string | null
      created_at?: string | null
      deletion?: string | null
      double_block?: string | null
      double_start?: string | null
      error_id?: string | null
      fio?: string | null
      function_call_params?: string | null
      function_error?: string | null
      id?: never
      last_100_messages?: string | null
      last_message?: string | null
      llm?: string | null
      message_ai_text?: string | null
      message_user_text?: string | null
      name_no_button?: string | null
      partner_code?: string | null
      progress?: string | null
      promo?: string | null
      promo_caps?: string | null
      recognized_id?: string | null
      recognized_name?: string | null
      sale_price?: string | null
      server_name?: string | null
      start_code_text?: string | null
      start_time?: string | null
      status?: string | null
      status_code?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      text_split_1?: string | null
      text_split_2?: string | null
      tokens_in_source?: number | null
      tokens_out_source?: number | null
      tokens_total?: number | null
      tokens_user?: number | null
      user_message?: string | null
      user_social_id?: string | null
    }
    Update: {
      api_key?: string | null
      bot_id?: string | null
      bot_reply?: string | null
      bot_token?: string | null
      channel_id?: string | null
      channel_name?: string | null
      code_and_start?: string | null
      created_at?: string | null
      deletion?: string | null
      double_block?: string | null
      double_start?: string | null
      error_id?: string | null
      fio?: string | null
      function_call_params?: string | null
      function_error?: string | null
      id?: never
      last_100_messages?: string | null
      last_message?: string | null
      llm?: string | null
      message_ai_text?: string | null
      message_user_text?: string | null
      name_no_button?: string | null
      partner_code?: string | null
      progress?: string | null
      promo?: string | null
      promo_caps?: string | null
      recognized_id?: string | null
      recognized_name?: string | null
      sale_price?: string | null
      server_name?: string | null
      start_code_text?: string | null
      start_time?: string | null
      status?: string | null
      status_code?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      text_split_1?: string | null
      text_split_2?: string | null
      tokens_in_source?: number | null
      tokens_out_source?: number | null
      tokens_total?: number | null
      tokens_user?: number | null
      user_message?: string | null
      user_social_id?: string | null
    }
    Relationships: []
  }
};
