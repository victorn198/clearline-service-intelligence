select complaint_id
from {{ source('raw', 'complaints') }}
where monetary_relief is distinct from
    case when lower(trim(company_response)) = 'closed with monetary relief' then 1 else 0 end
