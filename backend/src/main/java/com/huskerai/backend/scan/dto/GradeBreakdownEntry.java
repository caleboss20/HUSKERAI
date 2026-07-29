package com.huskerai.backend.scan.dto;

import com.huskerai.backend.common.HuskGrade;

public record GradeBreakdownEntry(HuskGrade grade, int count, double percentage) {}
