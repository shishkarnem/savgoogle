import type { Json } from "./jsonType";

export type SavTables = {
  map_cities: {
    Row: {
      created_at: string
      description: string | null
      id: string
      left: string
      link: string | null
      link_text: string | null
      logo: string | null
      name: string
      top: string
      updated_at: string
    }
    Insert: {
      created_at?: string
      description?: string | null
      id?: string
      left: string
      link?: string | null
      link_text?: string | null
      logo?: string | null
      name: string
      top: string
      updated_at?: string
    }
    Update: {
      created_at?: string
      description?: string | null
      id?: string
      left?: string
      link?: string | null
      link_text?: string | null
      logo?: string | null
      name?: string
      top?: string
      updated_at?: string
    }
    Relationships: []
  }
  message_templates: {
    Row: {
      created_at: string
      id: string
      inline_buttons: Json | null
      media_url: string | null
      message: string
      name: string
      updated_at: string
    }
    Insert: {
      created_at?: string
      id?: string
      inline_buttons?: Json | null
      media_url?: string | null
      message?: string
      name: string
      updated_at?: string
    }
    Update: {
      created_at?: string
      id?: string
      inline_buttons?: Json | null
      media_url?: string | null
      message?: string
      name?: string
      updated_at?: string
    }
    Relationships: []
  }
  partner_profile: {
    Row: {
      balance: number | null
      created_at: string
      first_name: string | null
      id: string
      last_name: string | null
      missions_completed: number | null
      photo_url: string | null
      promo: string | null
      rank: string | null
      referral_link: string | null
      referrals: number | null
      telegram_id: string
      updated_at: string
      username: string | null
    }
    Insert: {
      balance?: number | null
      created_at?: string
      first_name?: string | null
      id?: string
      last_name?: string | null
      missions_completed?: number | null
      photo_url?: string | null
      promo?: string | null
      rank?: string | null
      referral_link?: string | null
      referrals?: number | null
      telegram_id: string
      updated_at?: string
      username?: string | null
    }
    Update: {
      balance?: number | null
      created_at?: string
      first_name?: string | null
      id?: string
      last_name?: string | null
      missions_completed?: number | null
      photo_url?: string | null
      promo?: string | null
      rank?: string | null
      referral_link?: string | null
      referrals?: number | null
      telegram_id?: string
      updated_at?: string
      username?: string | null
    }
    Relationships: []
  }
  partners: {
    Row: {
      cases: string | null
      channel: string | null
      chat_id: string | null
      chat_message: string | null
      created_at: string
      expert_description: string | null
      fio: string | null
      fio_code_tg: string | null
      group_id: string | null
      id: string
      other: string | null
      partner_code: string | null
      personal_message: string | null
      photo_url: string | null
      promo: string | null
      pseudonym: string | null
      script_id: string | null
      spheres: string | null
      status: string | null
      telegram: string | null
      telegram_id: string | null
      timestamp: string | null
      title: string | null
      title_pseudonym: string | null
      tools: string | null
      type: string | null
      updated_at: string
    }
    Insert: {
      cases?: string | null
      channel?: string | null
      chat_id?: string | null
      chat_message?: string | null
      created_at?: string
      expert_description?: string | null
      fio?: string | null
      fio_code_tg?: string | null
      group_id?: string | null
      id?: string
      other?: string | null
      partner_code?: string | null
      personal_message?: string | null
      photo_url?: string | null
      promo?: string | null
      pseudonym?: string | null
      script_id?: string | null
      spheres?: string | null
      status?: string | null
      telegram?: string | null
      telegram_id?: string | null
      timestamp?: string | null
      title?: string | null
      title_pseudonym?: string | null
      tools?: string | null
      type?: string | null
      updated_at?: string
    }
    Update: {
      cases?: string | null
      channel?: string | null
      chat_id?: string | null
      chat_message?: string | null
      created_at?: string
      expert_description?: string | null
      fio?: string | null
      fio_code_tg?: string | null
      group_id?: string | null
      id?: string
      other?: string | null
      partner_code?: string | null
      personal_message?: string | null
      photo_url?: string | null
      promo?: string | null
      pseudonym?: string | null
      script_id?: string | null
      spheres?: string | null
      status?: string | null
      telegram?: string | null
      telegram_id?: string | null
      timestamp?: string | null
      title?: string | null
      title_pseudonym?: string | null
      tools?: string | null
      type?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  pseudonym_options: {
    Row: {
      created_at: string
      id: string
      value: string
    }
    Insert: {
      created_at?: string
      id?: string
      value: string
    }
    Update: {
      created_at?: string
      id?: string
      value?: string
    }
    Relationships: []
  }
  reminders: {
    Row: {
      created_at: string
      frequency_hours: number
      id: string
      inline_buttons: Json | null
      is_active: boolean
      max_sends: number | null
      media_url: string | null
      message: string
      status_trigger: string
      updated_at: string
    }
    Insert: {
      created_at?: string
      frequency_hours?: number
      id?: string
      inline_buttons?: Json | null
      is_active?: boolean
      max_sends?: number | null
      media_url?: string | null
      message?: string
      status_trigger: string
      updated_at?: string
    }
    Update: {
      created_at?: string
      frequency_hours?: number
      id?: string
      inline_buttons?: Json | null
      is_active?: boolean
      max_sends?: number | null
      media_url?: string | null
      message?: string
      status_trigger?: string
      updated_at?: string
    }
    Relationships: []
  }
  rules: {
    Row: {
      created_at: string
      id: string
      rule: string | null
      text_col: string | null
      updated_at: string
    }
    Insert: {
      created_at?: string
      id?: string
      rule?: string | null
      text_col?: string | null
      updated_at?: string
    }
    Update: {
      created_at?: string
      id?: string
      rule?: string | null
      text_col?: string | null
      updated_at?: string
    }
    Relationships: []
  }
  sav_agents: {
    Row: {
      about: string | null
      created_at: string
      full_name: string | null
      id: number
      url_bot: string | null
      url_prompt: string | null
      url_table: string | null
      url_telegram: string | null
      username: string | null
    }
    Insert: {
      about?: string | null
      created_at?: string
      full_name?: string | null
      id?: number
      url_bot?: string | null
      url_prompt?: string | null
      url_table?: string | null
      url_telegram?: string | null
      username?: string | null
    }
    Update: {
      about?: string | null
      created_at?: string
      full_name?: string | null
      id?: number
      url_bot?: string | null
      url_prompt?: string | null
      url_table?: string | null
      url_telegram?: string | null
      username?: string | null
    }
    Relationships: []
  }
  sav_cities: {
    Row: {
      avg_salary: number | null
      created_at: string
      id: string
      name: string
      updated_at: string
    }
    Insert: {
      avg_salary?: number | null
      created_at?: string
      id?: string
      name: string
      updated_at?: string
    }
    Update: {
      avg_salary?: number | null
      created_at?: string
      id?: string
      name?: string
      updated_at?: string
    }
    Relationships: []
  }
  sav_click_expert: {
    Row: {
      click_expert: string
      created_at: string
      expert_caps: string
      id: string
      reference_expert: string
    }
    Insert: {
      click_expert: string
      created_at?: string
      expert_caps: string
      id?: string
      reference_expert: string
    }
    Update: {
      click_expert?: string
      created_at?: string
      expert_caps?: string
      id?: string
      reference_expert?: string
    }
    Relationships: []
  }
  sav_click_tariff: {
    Row: {
      click_tariff: string
      created_at: string
      id: string
      tariff_caps: string
    }
    Insert: {
      click_tariff: string
      created_at?: string
      id?: string
      tariff_caps: string
    }
    Update: {
      click_tariff?: string
      created_at?: string
      id?: string
      tariff_caps?: string
    }
    Relationships: []
  }
  sav_client_messages: {
    Row: {
      client_id: string | null
      created_at: string
      direction: string
      error_message: string | null
      id: string
      inline_buttons: Json | null
      media: Json | null
      message: string | null
      sent_at: string
      status: string
      telegram_id: string | null
      template_name: string | null
    }
    Insert: {
      client_id?: string | null
      created_at?: string
      direction?: string
      error_message?: string | null
      id?: string
      inline_buttons?: Json | null
      media?: Json | null
      message?: string | null
      sent_at?: string
      status?: string
      telegram_id?: string | null
      template_name?: string | null
    }
    Update: {
      client_id?: string | null
      created_at?: string
      direction?: string
      error_message?: string | null
      id?: string
      inline_buttons?: Json | null
      media?: Json | null
      message?: string | null
      sent_at?: string
      status?: string
      telegram_id?: string | null
      template_name?: string | null
    }
    Relationships: [
      {
        foreignKeyName: "sav_client_messages_client_id_fkey"
        columns: ["client_id"]
        isOneToOne: false
        referencedRelation: "sav_clients"
        referencedColumns: ["id"]
      },
    ]
  }
  sav_clients: {
    Row: {
      act_date: string | null
      ai_employee_cost: string | null
      ai_tokens_price: string | null
      avg_salary: string | null
      block_date: string | null
      bot_token: string | null
      calculator_date: string | null
      channel: string | null
      city: string | null
      comment: string | null
      contract_url: string | null
      created_at: string
      department: string | null
      department_text: string | null
      employees_count: string | null
      expert_date: string | null
      expert_hand: string | null
      expert_name: string | null
      expert_pseudonym: string | null
      fio_hand: string | null
      full_name: string | null
      functionality: string | null
      id: string
      kp_text: string | null
      last_100_messages: string | null
      last_message: string | null
      payback: string | null
      payment_date: string | null
      product: string | null
      project: string | null
      project_code: string | null
      project_hand: string | null
      project_plan_url: string | null
      promo: string | null
      protalk_id: string | null
      protalk_send_status: string | null
      real_salary: string | null
      referral_code: string | null
      referred_by: string | null
      refund_amount: string | null
      region_salary: string | null
      rejection_date: string | null
      reminder_text: string | null
      reminder_time: string | null
      sav_cost: string | null
      script_id: string | null
      selected_expert: string | null
      send_status: string | null
      service: string | null
      service_price: string | null
      service_start_date: string | null
      service_type: string | null
      sheet_row_id: string | null
      software_price: string | null
      software_text: string | null
      start_date: string | null
      status: string | null
      status_hand: string | null
      tariff: string | null
      tariff_date: string | null
      telegram_client: string | null
      telegram_id: string | null
      updated_at: string
      work_end_date: string | null
      work_start_date: string | null
    }
    Insert: {
      act_date?: string | null
      ai_employee_cost?: string | null
      ai_tokens_price?: string | null
      avg_salary?: string | null
      block_date?: string | null
      bot_token?: string | null
      calculator_date?: string | null
      channel?: string | null
      city?: string | null
      comment?: string | null
      contract_url?: string | null
      created_at?: string
      department?: string | null
      department_text?: string | null
      employees_count?: string | null
      expert_date?: string | null
      expert_hand?: string | null
      expert_name?: string | null
      expert_pseudonym?: string | null
      fio_hand?: string | null
      full_name?: string | null
      functionality?: string | null
      id?: string
      kp_text?: string | null
      last_100_messages?: string | null
      last_message?: string | null
      payback?: string | null
      payment_date?: string | null
      product?: string | null
      project?: string | null
      project_code?: string | null
      project_hand?: string | null
      project_plan_url?: string | null
      promo?: string | null
      protalk_id?: string | null
      protalk_send_status?: string | null
      real_salary?: string | null
      referral_code?: string | null
      referred_by?: string | null
      refund_amount?: string | null
      region_salary?: string | null
      rejection_date?: string | null
      reminder_text?: string | null
      reminder_time?: string | null
      sav_cost?: string | null
      script_id?: string | null
      selected_expert?: string | null
      send_status?: string | null
      service?: string | null
      service_price?: string | null
      service_start_date?: string | null
      service_type?: string | null
      sheet_row_id?: string | null
      software_price?: string | null
      software_text?: string | null
      start_date?: string | null
      status?: string | null
      status_hand?: string | null
      tariff?: string | null
      tariff_date?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      updated_at?: string
      work_end_date?: string | null
      work_start_date?: string | null
    }
    Update: {
      act_date?: string | null
      ai_employee_cost?: string | null
      ai_tokens_price?: string | null
      avg_salary?: string | null
      block_date?: string | null
      bot_token?: string | null
      calculator_date?: string | null
      channel?: string | null
      city?: string | null
      comment?: string | null
      contract_url?: string | null
      created_at?: string
      department?: string | null
      department_text?: string | null
      employees_count?: string | null
      expert_date?: string | null
      expert_hand?: string | null
      expert_name?: string | null
      expert_pseudonym?: string | null
      fio_hand?: string | null
      full_name?: string | null
      functionality?: string | null
      id?: string
      kp_text?: string | null
      last_100_messages?: string | null
      last_message?: string | null
      payback?: string | null
      payment_date?: string | null
      product?: string | null
      project?: string | null
      project_code?: string | null
      project_hand?: string | null
      project_plan_url?: string | null
      promo?: string | null
      protalk_id?: string | null
      protalk_send_status?: string | null
      real_salary?: string | null
      referral_code?: string | null
      referred_by?: string | null
      refund_amount?: string | null
      region_salary?: string | null
      rejection_date?: string | null
      reminder_text?: string | null
      reminder_time?: string | null
      sav_cost?: string | null
      script_id?: string | null
      selected_expert?: string | null
      send_status?: string | null
      service?: string | null
      service_price?: string | null
      service_start_date?: string | null
      service_type?: string | null
      sheet_row_id?: string | null
      software_price?: string | null
      software_text?: string | null
      start_date?: string | null
      status?: string | null
      status_hand?: string | null
      tariff?: string | null
      tariff_date?: string | null
      telegram_client?: string | null
      telegram_id?: string | null
      updated_at?: string
      work_end_date?: string | null
      work_start_date?: string | null
    }
    Relationships: []
  }
  sav_contract_messages: {
    Row: {
      content: string | null
      contract_type: string
      created_at: string
      id: string
      role: string
      telegram_id: string
    }
    Insert: {
      content?: string | null
      contract_type: string
      created_at?: string
      id?: string
      role: string
      telegram_id: string
    }
    Update: {
      content?: string | null
      contract_type?: string
      created_at?: string
      id?: string
      role?: string
      telegram_id?: string
    }
    Relationships: []
  }
  sav_contracts: {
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
      telegram_id: string | null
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
      telegram_id?: string | null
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
      telegram_id?: string | null
      updated_at?: string
      ur_address?: string | null
    }
    Relationships: []
  }
  sav_crm_admins: {
    Row: {
      access_level: string
      created_at: string
      id: string
      name: string | null
      telegram_id: number
      updated_at: string
    }
    Insert: {
      access_level?: string
      created_at?: string
      id?: string
      name?: string | null
      telegram_id: number
      updated_at?: string
    }
    Update: {
      access_level?: string
      created_at?: string
      id?: string
      name?: string | null
      telegram_id?: number
      updated_at?: string
    }
    Relationships: []
  }
  sav_expert_selections: {
    Row: {
      created_at: string
      direction: string
      expert_id: string
      id: string
      selector_full_name: string | null
      selector_key: string
      selector_telegram_id: string | null
      selector_username: string | null
      source: string | null
      updated_at: string
    }
    Insert: {
      created_at?: string
      direction: string
      expert_id: string
      id?: string
      selector_full_name?: string | null
      selector_key: string
      selector_telegram_id?: string | null
      selector_username?: string | null
      source?: string | null
      updated_at?: string
    }
    Update: {
      created_at?: string
      direction?: string
      expert_id?: string
      id?: string
      selector_full_name?: string | null
      selector_key?: string
      selector_telegram_id?: string | null
      selector_username?: string | null
      source?: string | null
      updated_at?: string
    }
    Relationships: [
      {
        foreignKeyName: "sav_expert_selections_expert_id_fkey"
        columns: ["expert_id"]
        isOneToOne: false
        referencedRelation: "sav_experts"
        referencedColumns: ["id"]
      },
    ]
  }
  sav_experts: {
    Row: {
      cases: string | null
      created_at: string
      description: string | null
      greeting: string | null
      id: string
      other_info: string | null
      photo_url: string | null
      pseudonym: string | null
      sheet_row_id: string | null
      spheres: string | null
      status: string | null
      telegram: string | null
      telegram_id: string | null
      tools: string | null
      updated_at: string
    }
    Insert: {
      cases?: string | null
      created_at?: string
      description?: string | null
      greeting?: string | null
      id?: string
      other_info?: string | null
      photo_url?: string | null
      pseudonym?: string | null
      sheet_row_id?: string | null
      spheres?: string | null
      status?: string | null
      telegram?: string | null
      telegram_id?: string | null
      tools?: string | null
      updated_at?: string
    }
    Update: {
      cases?: string | null
      created_at?: string
      description?: string | null
      greeting?: string | null
      id?: string
      other_info?: string | null
      photo_url?: string | null
      pseudonym?: string | null
      sheet_row_id?: string | null
      spheres?: string | null
      status?: string | null
      telegram?: string | null
      telegram_id?: string | null
      tools?: string | null
      updated_at?: string
    }
    Relationships: []
  }
};
