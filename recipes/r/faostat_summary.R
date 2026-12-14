#!/usr/bin/env Rscript
# Standalone FAOSTAT bulk-download and summary check recipe (base R >= 4.4.0 only; zero CRAN deps).
# Independent of AgriNexus code. Credentials-free; never calls the FAOSTAT API.

OFFICIAL_CATALOGUE_URL <- "https://bulks-faostat.fao.org/production/datasets_E.json"
ALLOWED_HOST_PREFIX <- "https://bulks-faostat.fao.org/"

parse_args <- function(args) {
  out <- list(
    catalogue = OFFICIAL_CATALOGUE_URL,
    domain = "QCL",
    zip = NULL,
    synthetic = FALSE
  )
  i <- 1L
  while (i <= length(args)) {
    flag <- args[[i]]
    if (flag == "--catalogue" && i < length(args)) {
      out$catalogue <- args[[i + 1L]]
      i <- i + 2L
    } else if (flag == "--domain" && i < length(args)) {
      out$domain <- toupper(args[[i + 1L]])
      i <- i + 2L
    } else if (flag == "--zip" && i < length(args)) {
      out$zip <- args[[i + 1L]]
      i <- i + 2L
    } else if (flag == "--synthetic") {
      out$synthetic <- TRUE
      i <- i + 1L
    } else {
      stop(paste("Unknown or incomplete argument:", flag))
    }
  }
  out
}

verify_https_host <- function(url) {
  if (!startsWith(url, ALLOWED_HOST_PREFIX)) {
    stop(paste("Refusing URL outside", ALLOWED_HOST_PREFIX, ":", url))
  }
}

sha256_file <- function(path) {
  if (nzchar(Sys.which("sha256sum"))) {
    out <- system2("sha256sum", args = shQuote(path), stdout = TRUE)
    return(tolower(sub("\\s+.*$", "", trimws(out[[1L]]))))
  }
  if (nzchar(Sys.which("shasum"))) {
    out <- system2("shasum", args = c("-a", "256", shQuote(path)), stdout = TRUE)
    return(tolower(sub("\\s+.*$", "", trimws(out[[1L]]))))
  }
  if (nzchar(Sys.which("certutil"))) {
    out <- system2("certutil", args = c("-hashfile", shQuote(path), "SHA256"), stdout = TRUE)
    hex <- gsub("\\s+", "", out[[2L]])
    return(tolower(hex))
  }
  stop("No SHA-256 tool found (expected sha256sum, shasum, or certutil)")
}

# Extract DatasetCode, DateUpdate, and FileLocation for one domain from datasets_E.json using base R.
find_domain_entry <- function(cat_text, domain) {
  # Split on DatasetCode entries (each dataset object in datasets_E.json holds flat string fields).
  blocks <- strsplit(cat_text, '"DatasetCode"\\s*:\\s*"', perl = TRUE)[[1L]]
  if (length(blocks) < 2L) stop("No DatasetCode entries found in catalogue")
  for (blk in blocks[-1L]) {
    code <- regmatches(blk, regexpr('^[^"]*', blk, perl = TRUE))
    if (toupper(code) == domain) {
      loc_m <- regexpr('"FileLocation"\\s*:\\s*"([^"]+)"', blk, perl = TRUE)
      date_m <- regexpr('"DateUpdate"\\s*:\\s*"([^"]+)"', blk, perl = TRUE)
      if (loc_m < 0L) stop(paste("Missing FileLocation for domain", domain))
      loc_raw <- regmatches(blk, loc_m)
      file_location <- sub('^"FileLocation"\\s*:\\s*"([^"]+)"$', "\\1", loc_raw, perl = TRUE)
      verify_https_host(file_location)
      date_update <- ""
      if (date_m > 0L) {
        date_raw <- regmatches(blk, date_m)
        date_update <- substr(sub('^"DateUpdate"\\s*:\\s*"([^"]+)"$', "\\1", date_raw, perl = TRUE), 1L, 10L)
      }
      return(list(domain = domain, date_update = date_update, file_location = file_location))
    }
  }
  stop(paste("Domain not found in catalogue:", domain))
}

json_escape <- function(s) {
  s <- gsub("\\\\", "\\\\\\\\", s)
  s <- gsub('"', '\\\\"', s)
  paste0('"', s, '"')
}

format_int_map <- function(keys, vals) {
  if (length(keys) == 0L) return("{}")
  pairs <- vapply(seq_along(keys), function(idx) {
    paste0("    ", json_escape(keys[[idx]]), ": ", vals[[idx]])
  }, character(1L))
  paste0("{\n", paste(pairs, collapse = ",\n"), "\n  }")
}

format_str_map <- function(keys, vals) {
  if (length(keys) == 0L) return("{}")
  pairs <- vapply(seq_along(keys), function(idx) {
    paste0("    ", json_escape(keys[[idx]]), ": ", json_escape(vals[[idx]]))
  }, character(1L))
  paste0("{\n", paste(pairs, collapse = ",\n"), "\n  }")
}

main <- function() {
  opts <- parse_args(commandArgs(trailingOnly = TRUE))

  if (grepl("^https?://", opts$catalogue)) {
    verify_https_host(opts$catalogue)
    cat_tmp <- tempfile(fileext = ".json")
    on.exit(unlink(cat_tmp), add = TRUE)
    utils::download.file(opts$catalogue, cat_tmp, mode = "wb", quiet = TRUE)
    cat_text <- paste(readLines(cat_tmp, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
  } else {
    cat_text <- paste(readLines(opts$catalogue, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
  }

  meta <- find_domain_entry(cat_text, opts$domain)

  zip_path <- opts$zip
  if (is.null(zip_path)) {
    verify_https_host(meta$file_location)
    zip_path <- tempfile(fileext = ".zip")
    on.exit(unlink(zip_path), add = TRUE)
    utils::download.file(meta$file_location, zip_path, mode = "wb", quiet = TRUE)
  }

  zip_bytes <- as.integer(file.info(zip_path)$size)
  zip_sha <- sha256_file(zip_path)

  listing <- utils::unzip(zip_path, list = TRUE)
  unsafe <- listing$Name[grepl("(^/|\\\\|\\.\\.)", listing$Name)]
  if (length(unsafe) > 0L) stop(paste("Unsafe ZIP member path:", unsafe[[1L]]))
  members <- listing$Name[grepl("All_Data_\\(Normalized\\)\\.csv$", listing$Name)]
  if (length(members) == 0L) stop("No All_Data_(Normalized).csv member found in archive")
  member <- members[[1L]]

  exdir <- tempfile("faostat_csv_")
  dir.create(exdir)
  on.exit(unlink(exdir, recursive = TRUE), add = TRUE)
  utils::unzip(zip_path, files = member, exdir = exdir)
  csv_path <- file.path(exdir, member)

  df <- utils::read.csv(
    csv_path,
    stringsAsFactors = FALSE,
    colClasses = "character",
    check.names = FALSE,
    quote = "\"",
    comment.char = "",
    na.strings = character(0),
    fileEncoding = "UTF-8-BOM"
  )

  total_rows <- nrow(df)
  flags <- trimws(df[["Flag"]])
  flags[!nzchar(flags)] <- "(empty)"
  flag_tab <- table(flags)
  flag_keys <- sort(names(flag_tab))
  flag_vals <- as.integer(flag_tab[flag_keys])

  raw_vals <- trimws(df[["Value"]])
  is_missing <- !nzchar(raw_vals)
  rows_missing <- sum(is_missing)
  non_empty <- raw_vals[!is_missing]
  num_vals <- suppressWarnings(as.numeric(non_empty))
  valid_num <- !is.na(num_vals)
  rows_numeric <- sum(valid_num)
  rows_zero <- sum(num_vals[valid_num] == 0)

  # Strip leading apostrophe on M49 area codes (e.g. "'854" -> "854").
  area_codes <- trimws(df[["Area Code"]])
  raw_m49 <- trimws(df[["Area Code (M49)"]])
  clean_m49 <- sub("^'", "", raw_m49)
  valid_m49 <- grepl("^[0-9]{3}$", clean_m49)
  invalid_m49_count <- sum(!valid_m49)

  uniq_idx <- which(valid_m49 & !duplicated(area_codes))
  ord <- order(suppressWarnings(as.integer(area_codes[uniq_idx])), area_codes[uniq_idx])
  m49_keys <- area_codes[uniq_idx][ord]
  m49_vals <- clean_m49[uniq_idx][ord]

  lines <- c(
    "{",
    paste0('  "recipe": "r-bulk-summary",'),
    paste0('  "synthetic": ', if (opts$synthetic) "true" else "false", ","),
    paste0('  "domain": ', json_escape(meta$domain), ","),
    paste0('  "date_update": ', json_escape(meta$date_update), ","),
    paste0('  "catalogue_file_location": ', json_escape(meta$file_location), ","),
    paste0('  "zip_bytes": ', zip_bytes, ","),
    paste0('  "zip_sha256": ', json_escape(zip_sha), ","),
    paste0('  "csv_member": ', json_escape(member), ","),
    paste0('  "rows_total": ', total_rows, ","),
    paste0('  "rows_numeric": ', rows_numeric, ","),
    paste0('  "rows_zero": ', rows_zero, ","),
    paste0('  "rows_missing": ', rows_missing, ","),
    paste0('  "rows_by_flag": ', format_int_map(flag_keys, flag_vals), ","),
    paste0('  "area_to_m49": ', format_str_map(m49_keys, m49_vals), ","),
    paste0(
      '  "invalid_m49_count": ',
      invalid_m49_count,
      if (opts$synthetic) "," else ""
    )
  )
  if (opts$synthetic) {
    lines <- c(lines, '  "note": "Synthetic fixture output - not real FAOSTAT statistics."')
  }
  lines <- c(lines, "}")
  cat(paste(lines, collapse = "\n"), "\n", sep = "")
}

main()
