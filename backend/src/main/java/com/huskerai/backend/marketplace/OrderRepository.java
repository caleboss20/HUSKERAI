package com.huskerai.backend.marketplace;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order, UUID> {

  Page<Order> findByBuyer_IdOrSeller_IdOrderByCreatedAtDesc(
      UUID buyerId, UUID sellerId, Pageable pageable);
}
