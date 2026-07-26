package com.huskerai.backend.common;

import java.math.BigDecimal;

/**
 * Bags are the unit farmers and manufacturers actually think and speak in (per the proposal and
 * the mobile app's UI, which never shows a kg figure) - kg stays the canonical internal unit
 * everywhere real methodology is grounded (drying yield, reference market prices), and this is the
 * single conversion point at the API boundary.
 */
public final class Units {

  public static final BigDecimal KG_PER_BAG = BigDecimal.valueOf(45);

  private Units() {}
}
