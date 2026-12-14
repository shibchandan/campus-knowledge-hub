import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SectionCard } from "../components/SectionCard";
import { PortalIcon } from "../components/PortalIcons";
import { useCollege } from "../college/CollegeContext";
import { normalizeSearchValue } from "../lib/stringUtils";
import { useAuth } from "../auth/AuthContext";

const FILTERS = {
  city: "city",
  collegeType: "collegeType",
  sort: "sort"
};

function getCityFromLocation(location = "") {
  return location.split(",")[0]?.trim() || location;
}

function getCollegeType(college) {
  const name = `${college.name} ${college.shortName}`.toLowerCase();

  if (name.includes("indian institute of technology") || name.includes("iit")) {
    return "IIT";
  }

  if (name.includes("national institute of technology") || name.includes("nit")) {
    return "NIT";
  }

  if (name.includes("university")) {
    return "University";
  }

  return "Institute";
}

function FilterChip({ active, label, onClick, value }) {
  return (
    <button
      className={`filter-chip-button${active ? " active" : ""}`}
      onClick={onClick}
      type="button"
    >
      <span>{value ? `${label}: ${value}` : label}</span>
      <span className="filter-chip-caret" aria-hidden="true">
        {active ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
        )}
      </span>
    </button>
  );
}

function matchesCollegeSearch(college, rawTerm) {
  const term = normalizeSearchValue(rawTerm);

  if (!term) {
    return true;
  }

  const searchFields = [
    college.name,
    college.shortName,
    college.location,
    getCityFromLocation(college.location),
    getCollegeType(college)
  ]
    .map((value) => normalizeSearchValue(value))
    .filter(Boolean);

  return searchFields.some((field) => field.includes(term));
}

export function CollegeSelectorPage() {
  const navigate = useNavigate();
  const {
    colleges,
    visibleColleges = colleges,
    selectedCollege,
    selectCollegeById
  } = useCollege();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("name-asc");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedCollegeType, setSelectedCollegeType] = useState("");
  const [openFilter, setOpenFilter] = useState("");
  const [modalSearch, setModalSearch] = useState("");

  const cityOptions = useMemo(
    () =>
      [...new Set(visibleColleges.map((college) => getCityFromLocation(college.location)).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [visibleColleges]
  );

  const typeOptions = useMemo(
    () =>
      [...new Set(visibleColleges.map((college) => getCollegeType(college)).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [visibleColleges]
  );

  useEffect(() => {
    if (!openFilter) {
      setModalSearch("");
    }
  }, [openFilter]);

  const filteredColleges = useMemo(() => {
    const filtered = visibleColleges.filter((college) => {
      const collegeCity = getCityFromLocation(college.location);
      const collegeType = getCollegeType(college);

      return (
        matchesCollegeSearch(college, query) &&
        (!selectedCity || collegeCity === selectedCity) &&
        (!selectedCollegeType || collegeType === selectedCollegeType)
      );
    });

    filtered.sort((left, right) => {
      const leftIsUserCollege = user?.collegeName && left.name === user.collegeName;
      const rightIsUserCollege = user?.collegeName && right.name === user.collegeName;

      if (leftIsUserCollege && !rightIsUserCollege) return -1;
      if (!leftIsUserCollege && rightIsUserCollege) return 1;

      if (sortBy === "location-asc") {
        return left.location.localeCompare(right.location);
      }

      if (sortBy === "short-asc") {
        return left.shortName.localeCompare(right.shortName);
      }

      return left.name.localeCompare(right.name);
    });

    return filtered;
  }, [visibleColleges, query, selectedCity, selectedCollegeType, sortBy, user]);

  const popupOptions = useMemo(() => {
    const term = modalSearch.trim().toLowerCase();

    if (openFilter === FILTERS.city) {
      return cityOptions.filter((option) => !term || option.toLowerCase().includes(term));
    }

    if (openFilter === FILTERS.collegeType) {
      return typeOptions.filter((option) => !term || option.toLowerCase().includes(term));
    }

    if (openFilter === FILTERS.sort) {
      return [
        { label: "College Name (A-Z)", value: "name-asc" },
        { label: "City (A-Z)", value: "location-asc" },
        { label: "Short Name (A-Z)", value: "short-asc" }
      ].filter((option) => !term || option.label.toLowerCase().includes(term));
    }

    return [];
  }, [cityOptions, modalSearch, openFilter, typeOptions]);

  function handleOpenCollege(collegeId) {
    selectCollegeById(collegeId);
    navigate("/dashboard");
  }

  function handleOptionClick(option) {
    if (openFilter === FILTERS.city) {
      setSelectedCity(option);
    }

    if (openFilter === FILTERS.collegeType) {
      setSelectedCollegeType(option);
    }

    if (openFilter === FILTERS.sort) {
      setSortBy(option.value);
    }

    setOpenFilter("");
  }

  function clearAllFilters() {
    setQuery("");
    setSelectedCity("");
    setSelectedCollegeType("");
    setSortBy("name-asc");
    setOpenFilter("");
  }

  const activeFilterCount = [selectedCity, selectedCollegeType].filter(Boolean).length + (sortBy !== "name-asc" ? 1 : 0);

  return (
    <div className="page-stack">
      <h1 className="sr-only">Colleges</h1>
      <SectionCard
        title="Choose College Dashboard"
        description="Filter colleges and open any college dashboard."
        kicker={null}
      >
        <div className="college-search-wrap">
          <input
            className="college-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search college by name or location..."
            value={query}
          />

          <div className="filter-chip-row">
            <FilterChip
              active={openFilter === FILTERS.city}
              label="City"
              onClick={() => setOpenFilter((current) => (current === FILTERS.city ? "" : FILTERS.city))}
              value={selectedCity}
            />
            <FilterChip
              active={openFilter === FILTERS.collegeType}
              label="Type Of College"
              onClick={() =>
                setOpenFilter((current) => (current === FILTERS.collegeType ? "" : FILTERS.collegeType))
              }
              value={selectedCollegeType}
            />
            <FilterChip
              active={openFilter === FILTERS.sort}
              label="Sort"
              onClick={() => setOpenFilter((current) => (current === FILTERS.sort ? "" : FILTERS.sort))}
              value={
                sortBy === "location-asc"
                  ? "City"
                  : sortBy === "short-asc"
                    ? "Short Name"
                    : "College Name"
              }
            />
            <button className="action-button neutral" onClick={clearAllFilters} type="button">
              Clear All
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: "6px",
              background: "var(--glass-bg)", border: "1px solid var(--glass-border)", borderRadius: "6px",
              padding: "4px 10px", fontSize: "0.8125rem", color: "var(--glass-text-secondary)"
            }}>
              <span style={{ color: "var(--glass-text-muted)" }}>Active:</span>
              <strong style={{ color: "var(--glass-text-primary)", fontWeight: 500 }}>
                {selectedCollege ? selectedCollege.name : "None selected"}
              </strong>
            </span>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: "6px",
              background: "var(--glass-bg)", border: "1px solid var(--glass-border)", borderRadius: "6px",
              padding: "4px 10px", fontSize: "0.8125rem", color: "var(--glass-text-secondary)", fontVariantNumeric: "tabular-nums"
            }}>
              <strong style={{ color: "var(--glass-text-primary)", fontWeight: 500 }}>{filteredColleges.length}</strong> colleges
              {activeFilterCount ? <span style={{ color: "var(--color-primary, #2563eb)", marginLeft: "4px" }}>({activeFilterCount} active filter{activeFilterCount > 1 ? "s" : ""})</span> : null}
            </span>
          </div>
        </div>
      </SectionCard>

      {openFilter ? (
        <div className="filter-modal-overlay" onClick={() => setOpenFilter("")} role="presentation">
          <div className="filter-modal-card" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="filter-modal-header">
              <h3>
                {openFilter === FILTERS.city
                  ? "City"
                  : openFilter === FILTERS.collegeType
                    ? "Type Of College"
                    : "Sort Colleges"}
              </h3>
              <button className="action-button neutral" style={{ padding: '6px 10px' }} aria-label="Close filters" onClick={() => setOpenFilter("")} type="button">
                <PortalIcon name="x" size={14} />
              </button>
            </div>

            <input
              className="filter-modal-search"
              onChange={(event) => setModalSearch(event.target.value)}
              placeholder={
                openFilter === FILTERS.city
                  ? "Find cities"
                  : openFilter === FILTERS.collegeType
                    ? "Find college type"
                    : "Find sort option"
              }
              value={modalSearch}
            />

            <div className="filter-modal-options">
              {popupOptions.length ? (
                popupOptions.map((option) => {
                  const optionLabel = typeof option === "string" ? option : option.label;
                  const optionValue = typeof option === "string" ? option : option.value;
                  const checked =
                    (openFilter === FILTERS.city && selectedCity === optionValue) ||
                    (openFilter === FILTERS.collegeType && selectedCollegeType === optionValue) ||
                    (openFilter === FILTERS.sort && sortBy === optionValue);

                  return (
                    <button
                      className={`filter-modal-option${checked ? " active" : ""}`}
                      key={optionValue}
                      onClick={() => handleOptionClick(option)}
                      type="button"
                    >
                      <span className={`filter-modal-checkbox${checked ? " checked" : ""}`}>
                        {checked ? <PortalIcon name="check" size={12} /> : null}
                      </span>
                      <span>{optionLabel}</span>
                    </button>
                  );
                })
              ) : (
                <p className="muted">No matching options found.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <SectionCard
        title="College List"
        description="Open a college and continue with your existing department/branch/semester flow."
      >
        <div className="college-grid">
          {filteredColleges.map((college) => {
            const collegeType = getCollegeType(college);
            const typeClass =
              collegeType === "IIT" ? "type-iit" :
              collegeType === "NIT" ? "type-nit" :
              collegeType === "University" ? "type-uni" : "type-inst";

            return (
              <article
                className={`college-card college-card-enhanced ${typeClass}`}
                key={college.id}
              >
                <div className="college-card-body">
                  <div className="college-card-top-row">
                    <span className="college-type-badge">{collegeType}</span>
                  </div>
                  <h3 className="college-card-name">{college.name}</h3>
                  <p className="college-card-location">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, opacity: 0.7 }}>
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
                      <circle cx="12" cy="10" r="3"/>
                    </svg>
                    {college.location || "Campus location not added yet"}
                  </p>
                </div>
                <div className="college-card-footer">
                  <button
                    className="college-open-label stretched-link-btn"
                    onClick={() => handleOpenCollege(college.id)}
                    style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: 'inherit', display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-between' }}
                    type="button"
                  >
                    <span>Open Dashboard</span>
                    <span className="college-open-arrow">
                      <PortalIcon name="arrow-right" size={14} />
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
          {!filteredColleges.length ? <p className="muted">No colleges matched the current filters.</p> : null}
        </div>
      </SectionCard>
    </div>
  );
}
