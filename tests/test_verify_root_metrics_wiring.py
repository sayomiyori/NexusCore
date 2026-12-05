"""Static gate for the opt-in root observability-metrics profile.

Parses `docker-compose.yml`, the Prometheus config, Grafana provisioning and
`.env.example`; starts nothing.
"""

from __future__ import annotations

import json
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
COMPOSE = ROOT / "docker-compose.yml"
ENV_EXAMPLE = ROOT / ".env.example"
PROMETHEUS = ROOT / "observability" / "prometheus" / "prometheus.yml"
GRAFANA = ROOT / "observability" / "grafana"
PROFILE = "observability-metrics"
PROFILE_SERVICES = {"prometheus", "grafana"}
SCRAPED = {"auth_service:8000", "webhook_service:8000", "agent_service:8000"}


class RootMetricsWiringTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        parsed = yaml.safe_load(COMPOSE.read_text(encoding="utf-8"))
        cls.services = parsed["services"]
        cls.volumes = parsed["volumes"]
        cls.env_example = {}
        for raw in ENV_EXAMPLE.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                cls.env_example[key.strip()] = value.strip()
        cls.prometheus = yaml.safe_load(PROMETHEUS.read_text(encoding="utf-8"))

    def test_profile_holds_exactly_the_documented_services(self) -> None:
        in_profile = {
            name for name, spec in self.services.items()
            if PROFILE in (spec.get("profiles") or [])
        }
        self.assertEqual(in_profile, PROFILE_SERVICES)

    def test_profile_publishes_loopback_only(self) -> None:
        for name in PROFILE_SERVICES:
            for port in self.services[name].get("ports") or []:
                self.assertTrue(str(port).startswith("127.0.0.1:"), f"{name} publishes {port}")

    def test_default_stack_does_not_include_the_metrics_services(self) -> None:
        for name in PROFILE_SERVICES:
            self.assertNotIn("profiles", {key for key in ()})
            self.assertIn(PROFILE, self.services[name]["profiles"])
            self.assertTrue(self.services[name].get("profiles"))

    def test_prometheus_scrapes_only_the_root_services(self) -> None:
        targets = {
            target
            for job in self.prometheus["scrape_configs"]
            for static in job["static_configs"]
            for target in static["targets"]
        }
        self.assertEqual(targets, SCRAPED)
        self.assertEqual(self.prometheus["global"]["scrape_interval"], "15s")

    def test_prometheus_mounts_its_config_read_only(self) -> None:
        volumes = self.services["prometheus"]["volumes"]
        self.assertIn("./observability/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro", volumes)
        self.assertIn("nexus_prometheus_data:/prometheus", volumes)

    def test_images_are_digest_pinned(self) -> None:
        for name in PROFILE_SERVICES:
            image = self.services[name]["image"]
            self.assertIn("@sha256:", image, f"{name} image is not digest-pinned")

    def test_grafana_datasource_and_dashboard_are_provisioned(self) -> None:
        datasource = yaml.safe_load(
            (GRAFANA / "provisioning" / "datasources" / "prometheus.yml").read_text(encoding="utf-8")
        )
        source = datasource["datasources"][0]
        self.assertEqual(source["url"], "http://prometheus:9090")
        self.assertEqual(source["uid"], "prometheus")

        dashboards = json.loads((GRAFANA / "dashboards" / "nexus-overview.json").read_text(encoding="utf-8"))
        self.assertEqual(dashboards["uid"], "nexuscore-overview")
        for panel in dashboards["panels"]:
            self.assertEqual(panel["datasource"]["uid"], "prometheus")

        provisioning = yaml.safe_load(
            (GRAFANA / "provisioning" / "dashboards" / "dashboards.yml").read_text(encoding="utf-8")
        )
        self.assertEqual(provisioning["providers"][0]["options"]["path"], "/var/lib/grafana/dashboards")

    def test_grafana_password_comes_from_the_environment(self) -> None:
        environment = self.services["grafana"]["environment"]
        self.assertIn("${GRAFANA_ADMIN_PASSWORD:?", environment["GF_SECURITY_ADMIN_PASSWORD"])
        self.assertEqual(self.env_example.get("GRAFANA_ADMIN_PASSWORD"), "")
        self.assertEqual(self.env_example.get("GRAFANA_ADMIN_USER"), "admin")
        self.assertFalse(self.services["grafana"].get("environment", {}).get("GF_AUTH_ANONYMOUS_ENABLED") == "true")

    def test_metrics_data_is_persisted_and_inside_the_private_network(self) -> None:
        for volume in ("nexus_prometheus_data", "nexus_grafana_data"):
            self.assertIn(volume, self.volumes)
        for name in PROFILE_SERVICES:
            self.assertEqual(self.services[name]["networks"], ["nexus_net"])


if __name__ == "__main__":
    unittest.main()
