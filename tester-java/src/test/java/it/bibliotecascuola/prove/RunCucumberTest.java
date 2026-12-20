package it.bibliotecascuola.prove;

import org.junit.platform.suite.api.IncludeEngines;
import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/**
 * Il "runner": fa girare tutti gli scenari della cartella features/ con JUnit.
 * In IntelliJ: tasto verde ▶️ accanto alla classe (oppure accanto a uno Scenario nel file .feature).
 * Da terminale: mvn test   (solo alcuni: mvn test -Dcucumber.filter.tags="@B47")
 * Le altre impostazioni (glue, report) sono in src/test/resources/junit-platform.properties.
 */
@Suite
@IncludeEngines("cucumber")
@SelectPackages("features")
public class RunCucumberTest {
}
