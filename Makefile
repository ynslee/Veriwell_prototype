BACKEND_TEST_MODE ?= compose
PYTEST_ARGS ?=
TEST_COMPOSE = docker compose --project-name veriwell-tests --env-file .env.test.example -f compose.yaml -f compose.test.yaml

.PHONY: test-backend test-contract test-backend-stop

# CI uses its PostgreSQL service and installed Python dependencies. Locally,
# the default Compose project supplies Python and a separate PostgreSQL volume.
test-backend:
ifeq ($(BACKEND_TEST_MODE),local)
	cd server && pytest $(PYTEST_ARGS)
else
	$(TEST_COMPOSE) run --build --rm web pytest $(PYTEST_ARGS)
endif

test-contract:
	mkdir -p mobile/artifacts/contracts
	$(TEST_COMPOSE) -f compose.contract.yaml run --build --rm web pytest tests/test_mobile_contract.py -q
	cd mobile && npm run test:contract

test-backend-stop:
	$(TEST_COMPOSE) down
