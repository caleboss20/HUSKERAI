package com.huskerai.backend.scan;

/** One photo of a multi-shot pile scan (or the single photo of an ordinary scan - N=1). */
public record ScanImage(byte[] bytes, String contentType) {}
