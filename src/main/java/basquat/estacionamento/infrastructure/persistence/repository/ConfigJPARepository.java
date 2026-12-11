package basquat.estacionamento.infrastructure.persistence.repository;

import basquat.estacionamento.infrastructure.persistence.entity.ConfigEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConfigJPARepository extends JpaRepository<ConfigEntity, String> {
}
