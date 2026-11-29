"""Тесты утилит парсинга URL, доменов ATS и ключей компаний."""
from job_filter.utils.urls import (
    extract_host,
    extract_root_domain,
    find_domain_in_map,
    is_search_aggregator_domain,
    is_utility_or_captcha_domain,
    normalize_company_key,
)


def test_extract_root_domain_ats():
    assert extract_root_domain("https://careers.icims.com/jobs/123") == "icims.com"
    assert extract_root_domain("sub.domain.cims.com") == "cims.com"
    assert extract_root_domain("company.myworkdayjobs.com/en-US/careers") == "myworkdayjobs.com"
    assert extract_root_domain("https://boards.greenhouse.io/corp") == "greenhouse.io"


def test_extract_root_domain_cctld():
    assert extract_root_domain("https://jobs.example.co.uk/role") == "example.co.uk"
    assert extract_root_domain("https://test.corp.com.au/apply") == "corp.com.au"
    assert extract_root_domain("https://www.google.com") == "google.com"


def test_extract_host():
    assert extract_host("https://www.example.com/path?q=1") == "example.com"
    assert extract_host("http://sub.domain.org:8080/") == "sub.domain.org"
    assert extract_host("just-a-domain.io") == "just-a-domain.io"
    assert extract_host("") == ""


def test_normalize_company_key():
    assert normalize_company_key("  Google   LLC  ") == "google llc"
    assert normalize_company_key(None) == ""


def test_find_domain_in_map():
    bad_map = {"icims.com": "Bad board", "cims.com": "Bad board"}
    assert find_domain_in_map("jobs.icims.com", bad_map) == "icims.com"
    assert find_domain_in_map("cims.com", bad_map) == "cims.com"
    assert find_domain_in_map("good-site.com", bad_map) is None


def test_is_utility_or_captcha_domain():
    assert is_utility_or_captcha_domain("https://newassets.hcaptcha.com/captcha/v1/something") is True
    assert is_utility_or_captcha_domain("hcaptcha.com") is True
    assert is_utility_or_captcha_domain("https://www.google.com/recaptcha/api.js") is True
    assert is_utility_or_captcha_domain("challenges.cloudflare.com") is True
    assert is_utility_or_captcha_domain("https://jobs.lever.co/corp") is False
    assert is_utility_or_captcha_domain("greenhouse.io") is False
    assert is_utility_or_captcha_domain(None) is False


def test_is_search_aggregator_domain():
    assert is_search_aggregator_domain("https://www.linkedin.com/jobs/view/12345") is True
    assert is_search_aggregator_domain("linkedin.com") is True
    assert is_search_aggregator_domain("https://hirify.me/jobs/1364896") is True
    assert is_search_aggregator_domain("hirify.me") is True
    assert is_search_aggregator_domain("https://www.upwork.com/jobs/~01a2b3c4") is True
    assert is_search_aggregator_domain("upwork.com") is True
    assert is_search_aggregator_domain("jobs.lever.co") is False
    assert is_search_aggregator_domain("boards.greenhouse.io") is False
    assert is_search_aggregator_domain("cims.com") is False
    assert is_search_aggregator_domain(None) is False


def test_scrape_linkedin_search_retries_on_429_and_dns(monkeypatch):
    import requests
    from job_filter.scraping.linkedin import scrape_linkedin_search

    html_page = """
    <div class="base-search-card" data-entity-urn="urn:li:jobPosting:999001">
      <h3 class="base-search-card__title">Senior AI Agent Engineer (Remote)</h3>
      <h4 class="base-search-card__subtitle"><a href="https://linkedin.com/company/acme">Acme AI</a></h4>
      <span class="job-search-card__location">EMEA</span>
      <time datetime="2026-11-08">Today</time>
    </div>
    """

    calls = {"count": 0, "params": []}

    class DummyResp:
        def __init__(self, status_code: int, text: str = "", headers: dict | None = None):
            self.status_code = status_code
            self.text = text
            self.headers = headers or {}

    def fake_get(self, url, params=None, headers=None, timeout=15):
        calls["count"] += 1
        calls["params"].append(dict(params or {}))
        if calls["count"] == 1:
            raise requests.ConnectionError("NameResolutionError: Failed to resolve www.linkedin.com")
        if calls["count"] == 2:
            return DummyResp(429, headers={"Retry-After": "0"})
        return DummyResp(200, text=html_page)

    monkeypatch.setattr(requests.Session, "get", fake_get)
    monkeypatch.setattr("job_filter.scraping.linkedin.time.sleep", lambda _: None)

    df = scrape_linkedin_search("Agentic Engineer Remote", "EMEA", results_wanted=10, page_delay_range=(0, 0))
    assert len(df) == 1
    assert df.iloc[0]["id"] == "li-999001"
    assert bool(df.iloc[0]["is_remote"]) is True
    assert df.attrs.get("had_rate_limit") is True
    assert not df.attrs.get("errors")

    sent = calls["params"][-1]
    assert sent["f_WT"] == "2"
    assert sent["f_E"] == "4,5"
    assert sent["f_JT"] == "F,C"
    assert "sortBy" not in sent
    assert sent["keywords"] == "Agentic Engineer"


def test_is_explicit_us_location():
    from job_filter.scoring.geo import detect_non_target_card_location, is_explicit_us_location

    assert is_explicit_us_location("New York, NY, USA") is True
    assert is_explicit_us_location("Austin, TX") is True
    assert is_explicit_us_location("United States") is True
    assert is_explicit_us_location("Atlanta Metropolitan Area") is True
    assert is_explicit_us_location("San Francisco, CA, USA", "Senior Engineer (Worldwide)") is False
    assert is_explicit_us_location("New York, NY, USA", "Staff Engineer (EMEA)") is False
    assert is_explicit_us_location("EMEA") is False
    assert is_explicit_us_location("Worldwide") is False
    assert is_explicit_us_location("London, United Kingdom") is False
    assert is_explicit_us_location(None) is False

    assert detect_non_target_card_location("New York, NY, USA") == "us_only_lock"
    assert detect_non_target_card_location("Bengaluru, Karnataka, India") == "single_country_lock:India-only"
    assert detect_non_target_card_location("Mont-Royal, Quebec, Canada") == "single_country_lock:Canada-only"
    assert detect_non_target_card_location("Seoul, South Korea") == "single_country_lock:South Korea-only"
    assert detect_non_target_card_location("Pasig, National Capital Region, Philippines") == "single_country_lock:Philippines-only"
    assert detect_non_target_card_location("Singapore") == "single_country_lock:Singapore-only"
    assert detect_non_target_card_location("Bengaluru, India", "Staff AI Engineer (Worldwide)") is None
    assert detect_non_target_card_location("EMEA") is None
    assert detect_non_target_card_location("London, United Kingdom") is None

