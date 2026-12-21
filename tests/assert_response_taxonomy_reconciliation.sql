-- Independent from the Python classifications. Missing company responses stay in the denominator.
with expected as (
    select company, product, count(*) as n,
        avg(case when lower(trim(company_response)) = 'closed with monetary relief' then 1.0 else 0.0 end) as relief,
        sum(case when timely = 1 then 1.0 else 0.0 end) / nullif(count(timely), 0) as on_time,
        sum(has_narrative) as narratives
    from {{ source('raw', 'complaints') }}
    group by 1, 2 having count(*) >= 25
), published as (
    select * from {{ ref('mart_response_performance') }}
)
select e.company as expected_company, p.company as published_company
from expected e full outer join published p on e.company = p.company and e.product = p.product
where e.company is null or p.company is null or e.n is distinct from p.complaints
   or e.narratives is distinct from p.narrative_count
   or p.monetary_relief_rate is null or abs(e.relief-p.monetary_relief_rate)>1e-12
   or (e.on_time is null) <> (p.timely_rate is null) or abs(e.on_time-p.timely_rate)>1e-12
